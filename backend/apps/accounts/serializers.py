from rest_framework import serializers
from django.contrib.auth import get_user_model
from apps.accounts.models import Workspace, Brand, WorkspaceMembership
import uuid

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'role', 'created_at')


class WorkspaceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Workspace
        fields = ('id', 'name', 'type', 'owner', 'created_at', 'use_llm_sentiment_analysis')
        read_only_fields = ('owner',)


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
        username = base_username
        # Ensure uniqueness by appending a short random suffix if needed
        while User.objects.filter(username=username).exists():
            username = f"{base_username}_{uuid.uuid4().hex[:6]}"
        
        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            role=validated_data.get('role', User.Roles.ADMIN)
        )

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

