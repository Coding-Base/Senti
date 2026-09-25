from rest_framework import serializers
from django.contrib.auth import get_user_model
from apps.accounts.models import Workspace, Brand, WorkspaceMembership, AICreditUsage
import uuid

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'role', 'created_at')


class WorkspaceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Workspace
        fields = (
            'id', 'name', 'type', 'owner', 'created_at', 
            'use_llm_sentiment_analysis',
            't1_max_age_hours', 't1_interval_hours',
            't2_max_age_hours', 't2_interval_hours',
            't3_max_age_hours', 't3_interval_hours',
            'proposal_theme', 'proposal_primary_color', 'proposal_font_style', 'proposal_show_watermark',
            'report_theme', 'report_primary_color', 'report_font_style', 'report_show_watermark'
        )
        read_only_fields = ('owner',)


class AICreditUsageSerializer(serializers.ModelSerializer):
    class Meta:
        model = AICreditUsage
        fields = ('id', 'feature', 'model_name', 'prompt_tokens', 'completion_tokens', 'total_tokens', 'cost', 'metadata', 'used_at')



class BrandSerializer(serializers.ModelSerializer):
    class Meta:
        model = Brand
        fields = ('id', 'workspace', 'name', 'logo_url', 'created_at')


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)
    workspace_name = serializers.CharField(write_only=True)
    workspace_type = serializers.ChoiceField(
        choices=Workspace.Types.choices,
        write_only=True,
        default=Workspace.Types.BRAND
    )

    class Meta:
        model = User
        fields = ('id', 'email', 'password', 'role', 'workspace_name', 'workspace_type')

    def create(self, validated_data):
        workspace_name = validated_data.pop('workspace_name')
        workspace_type = validated_data.pop('workspace_type')
        password = validated_data.pop('password')
        
        email = validated_data['email']
        base_username = email.split('@')[0]
        from django.db import IntegrityError
        
        max_retries = 5
        for i in range(max_retries):
            username = f"{base_username}_{uuid.uuid4().hex[:6]}"
            try:
                user = User.objects.create_user(
                    username=username,
                    email=email,
                    password=password,
                    role=validated_data.get('role', User.Roles.ADMIN)
                )
                break
            except IntegrityError:
                if i == max_retries - 1:
                    raise

        # Automatically create the first workspace for the user
        workspace = Workspace.objects.create(
            name=workspace_name,
            type=workspace_type,
            owner=user
        )

        # Automatically add the user as an ADMIN member of their new workspace
        WorkspaceMembership.objects.create(
            workspace=workspace,
            user=user,
            role=WorkspaceMembership.Roles.ADMIN
        )

        return user

