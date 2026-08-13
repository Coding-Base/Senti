import requests
import json
import logging
from django.conf import settings
from django.db.models import F
from apps.influencers.models import OrganicBenchmark
from apps.sentiment.models import OrganicComment, Comment
from apps.campaigns.models import TrackedPost

logger = logging.getLogger(__name__)


class LLMService:
    """
    Service responsible for interacting with the DeepSeek LLM
    to generate qualitative insights, predict campaign outcome,
    highlight key comments, extract keywords, and perform per-creator
    analysis for proposal enhancement.
    """

    @classmethod
    def generate_proposal_insights(cls, campaign):
        # Check workspace toggle
        if campaign.workspace and not campaign.workspace.use_llm_sentiment_analysis:
            logger.info("LLM sentiment analysis disabled in workspace settings. Using mock proposal insights.")
            return cls._get_mock_insights(campaign)

        api_key = getattr(settings, 'DEEP_SEEK_SECRET', None)
        if not api_key:
            logger.warning("DEEP_SEEK_SECRET not configured. Using mock insights.")
            return cls._get_mock_insights(campaign)
        
        campaign_influencers = campaign.campaign_influencers.all()
        if not campaign_influencers:
            return {
                "summary": "No creators assigned to this campaign proposal yet.",
                "public_opinion": "N/A",
                "prediction": "N/A",
                "top_positive_comments": [],
                "top_negative_comments": [],
                "positive_keywords": [],
                "negative_keywords": [],
                "creators_analysis": []
            }
        
        # Gather recent comments directly from organic comments of the selected influencers
        all_comments_text = []
        creator_names = []
        for ci in campaign_influencers:
            inf = ci.influencer
            creator_names.append(inf.display_name)
            
            # Fetch the top 25 recent posts (more than 20) with NULLS LAST
            benchmarks = OrganicBenchmark.objects.filter(
                influencer=inf
            ).order_by(
                F('post_created_at').desc(nulls_last=True)
            )[:25]
            
            # Fetch up to 50 comments across these posts
            org_comments = OrganicComment.objects.filter(
                organic_post__in=benchmarks
            ).order_by('-organic_post__post_created_at')[:50]
            
            for c in org_comments:
                author = c.author_handle or 'user'
                all_comments_text.append(f"[{inf.display_name} - @{author}]: {c.text}")
                    
        creators_list_str = ", ".join(creator_names)
        brand_name = campaign.brand.name if campaign.brand else "the brand"
        
        if not all_comments_text:
            logger.warning(f"No organic comments found in database for campaign {campaign.id} influencers.")
            comments_block = "No organic comments available in the database for the creators in this campaign."
            prompt_instruction = (
                f"Note: Since no comments were found in the database, perform your qualitative analysis, "
                f"sentiment drivers, and strategic prediction based on the campaign goal, the brand '{brand_name}', "
                f"and the creators' niches/roster. For the top positive and negative comments fields, "
                f"generate hypothetical high-relevance representative comments that match the expected audience reaction."
            )
        else:
            # Let the LLM analyze up to 150 comments (e.g. 50 comments per creator across 3 creators)
            comments_block = "\n".join(all_comments_text[:150])
            prompt_instruction = "Based on the provided real organic comments, perform a qualitative analysis."

        prompt = f"""
You are an expert marketing strategist analyzing audience comments for a campaign proposal on Sentimentri.
The campaign goal is: "{campaign.goal or 'Brand Awareness and Engagement'}"
The brand is: "{brand_name}"
The budget is: {campaign.budget} {campaign.currency}
The selected roster of creators is: {creators_list_str}

Here is the list of organic comments from the target audience of these creators (each comment is prefixed with their name):
---
{comments_block}
---

{prompt_instruction}

Return a JSON object with the following fields:
1. "summary": A detailed summary (2-3 paragraphs) explaining what is driving the sentiment score, highlighting the key themes, positive aspects, and negative critiques.
2. "public_opinion": A concise description (1-2 sentences) of the general public perception of the creators in relation to this campaign.
3. "prediction": A realistic strategic prediction of what is likely to happen if this campaign is executed (potential ROI, brand safety risks, or audience receptivity).
4. "top_positive_comments": A list of up to 4 comments that represent strong positive drivers. Each item should be a dict with keys "author" and "text".
5. "top_negative_comments": A list of up to 4 comments that represent concerns or negative feedback. Each item should be a dict with keys "author" and "text".
6. "positive_keywords": A list of up to 8 keywords or short key phrases extracted from comments that represent positive drivers (e.g. "relatable content", "authentic vibe").
7. "negative_keywords": A list of up to 8 keywords or short key phrases extracted from comments that represent negative friction (e.g. "sponsored ad", "forced delivery").
8. "creators_analysis": A list of objects, one for each creator in the roster ({creators_list_str}). Each object must have keys:
   - "name": The creator's exact display name (e.g., "Kirk Franklin").
   - "qualitative_sentiment": A 1-2 sentence qualitative analysis explaining what specific topics or audience feelings drive their sentiment score (either positive or negative).

Do not return anything except the raw JSON. Do not wrap it in markdown code blocks.
"""
        
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}"
        }
        
        payload = {
            "model": "deepseek-chat",
            "messages": [
                {"role": "system", "content": "You are a professional marketing analyst who outputs valid JSON only."},
                {"role": "user", "content": prompt}
            ],
            "temperature": 0.2,
            "response_format": {"type": "json_object"}
        }
        
        try:
            response = requests.post("https://api.deepseek.com/chat/completions", headers=headers, json=payload, timeout=20)
            if response.status_code == 200:
                result = response.json()
                content = result['choices'][0]['message']['content'].strip()
                
                if content.startswith("```json"):
                    content = content[7:]
                if content.endswith("```"):
                    content = content[:-3]
                content = content.strip()
                
                parsed_data = json.loads(content)
                return parsed_data
            else:
                logger.error(f"DeepSeek API error: {response.status_code} - {response.text}")
                return cls._get_mock_insights(campaign)
        except Exception as e:
            logger.error(f"Failed to generate LLM insights: {str(e)}")
            return cls._get_mock_insights(campaign)

    @classmethod
    def generate_influencer_proposal_insights(cls, campaign_influencer):
        """
        Generates qualitative proposal insights for a single influencer assigned to a campaign.
        """
        campaign = campaign_influencer.campaign
        inf = campaign_influencer.influencer
        
        # Check workspace toggle
        if campaign.workspace and not campaign.workspace.use_llm_sentiment_analysis:
            logger.info(f"LLM sentiment analysis disabled in workspace settings. Using mock proposal insights for {inf.display_name}.")
            return cls._get_influencer_mock_insights(campaign_influencer)

        api_key = getattr(settings, 'DEEP_SEEK_SECRET', None)
        if not api_key:
            logger.warning("DEEP_SEEK_SECRET not configured. Using mock insights.")
            return cls._get_influencer_mock_insights(campaign_influencer)
            
        brand_name = campaign.brand.name if campaign.brand else "the brand"
        
        # Query recent comments from this creator's platform accounts
        # Fetch the top 25 recent posts (more than 20) with NULLS LAST
        benchmarks = OrganicBenchmark.objects.filter(
            influencer=inf
        ).order_by(
            F('post_created_at').desc(nulls_last=True)
        )[:25]
        
        # Fetch up to 50 comments across these posts
        org_comments = OrganicComment.objects.filter(
            organic_post__in=benchmarks
        ).order_by('-organic_post__post_created_at')[:50]
        
        all_comments_text = []
        for c in org_comments:
            author = c.author_handle or 'user'
            all_comments_text.append(f"[{inf.display_name} - @{author}]: {c.text}")
            
        if not all_comments_text:
            logger.warning(f"No organic comments found in database for influencer {inf.display_name}.")
            comments_block = f"No organic comments available in the database for {inf.display_name}."
            prompt_instruction = (
                f"Note: Since no comments were found in the database, perform your qualitative analysis, "
                f"sentiment drivers, and strategic prediction based on the campaign goal, the brand '{brand_name}', "
                f"and {inf.display_name}'s specific niche: {inf.niche or 'content creation'}. "
                f"For the top positive and negative comments fields, generate hypothetical high-relevance "
                f"representative comments that match the expected audience reaction to {inf.display_name}."
            )
        else:
            comments_block = "\n".join(all_comments_text[:50])
            prompt_instruction = f"Based on the provided real organic comments for {inf.display_name}, perform a qualitative analysis."

        prompt = f"""
You are an expert marketing strategist analyzing audience comments for a campaign proposal on Sentimentri.
The campaign goal is: "{campaign.goal or 'Brand Awareness and Engagement'}"
The brand is: "{brand_name}"
The budget is: {campaign.budget} {campaign.currency}
The influencer being analyzed is: {inf.display_name} (Niche: {inf.niche or 'content creation'})

Here is the list of organic comments from the target audience of {inf.display_name}:
---
{comments_block}
---

{prompt_instruction}

Return a JSON object with the following fields:
1. "summary": A detailed summary (2-3 paragraphs) explaining what is driving the sentiment score for {inf.display_name}, highlighting the key themes, positive aspects, and negative critiques.
2. "public_opinion": A concise description (1-2 sentences) of the general public perception of {inf.display_name} in relation to this campaign.
3. "prediction": A realistic strategic prediction of what is likely to happen if this campaign is executed with {inf.display_name} (potential ROI, brand safety risks, or audience receptivity).
4. "top_positive_comments": A list of up to 4 comments that represent strong positive drivers. Each item should be a dict with keys "author" and "text".
5. "top_negative_comments": A list of up to 4 comments that represent concerns or negative feedback. Each item should be a dict with keys "author" and "text".
6. "positive_keywords": A list of up to 8 keywords or short key phrases extracted from comments that represent positive drivers (e.g. "relatable content", "authentic vibe").
7. "negative_keywords": A list of up to 8 keywords or short key phrases extracted from comments that represent negative friction (e.g. "sponsored ad", "forced delivery").

Do not return anything except the raw JSON. Do not wrap it in markdown code blocks.
"""
        
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}"
        }
        
        payload = {
            "model": "deepseek-chat",
            "messages": [
                {"role": "system", "content": "You are a professional marketing analyst who outputs valid JSON only."},
                {"role": "user", "content": prompt}
            ],
            "temperature": 0.2,
            "response_format": {"type": "json_object"}
        }
        
        try:
            response = requests.post("https://api.deepseek.com/chat/completions", headers=headers, json=payload, timeout=20)
            if response.status_code == 200:
                result = response.json()
                content = result['choices'][0]['message']['content'].strip()
                
                if content.startswith("```json"):
                    content = content[7:]
                if content.endswith("```"):
                    content = content[:-3]
                content = content.strip()
                
                parsed_data = json.loads(content)
                return parsed_data
            else:
                logger.error(f"DeepSeek API error: {response.status_code} - {response.text}")
                return cls._get_influencer_mock_insights(campaign_influencer)
        except Exception as e:
            logger.error(f"Failed to generate LLM insights for influencer: {str(e)}")
            return cls._get_influencer_mock_insights(campaign_influencer)

    @classmethod
    def _get_mock_insights(cls, campaign):
        campaign_influencers = campaign.campaign_influencers.all()
        creator_names = [ci.influencer.display_name for ci in campaign_influencers]
        brand_name = campaign.brand.name if campaign.brand else "the brand"
        
        creators_analysis = []
        for name in creator_names:
            creators_analysis.append({
                "name": name,
                "qualitative_sentiment": f"Audience sentiment for {name} is generally positive, driven by high authenticity and alignment with the campaign goals."
            })
            
        if not creators_analysis:
            creators_analysis = [{"name": "Creator", "qualitative_sentiment": "N/A"}]

        return {
            "summary": f"Audience engagement for this campaign roster indicates healthy brand affinity. Positive sentiment is driven by the authenticity of the creators and strong alignment with {brand_name}. Minor concerns are focused on price and execution feasibility.",
            "public_opinion": f"The general public perception is highly favorable, looking forward to the collaboration between {brand_name} and the creator roster.",
            "prediction": f"The campaign is predicted to achieve high brand relevance and positive sentiment lift, with low risk to brand safety.",
            "top_positive_comments": [
                {"author": "user_1", "text": "This is going to be amazing!"},
                {"author": "user_2", "text": f"Excited for this collaboration with {brand_name}."}
            ],
            "top_negative_comments": [
                {"author": "user_3", "text": "Hope this isn't just another generic sponsored ad."},
                {"author": "user_4", "text": "Price details?"}
            ],
            "positive_keywords": ["collaboration", "excitement", "authentic", "relevance"],
            "negative_keywords": ["sponsored", "pricing", "authenticity concerns"],
            "creators_analysis": creators_analysis
        }

    @classmethod
    def _get_influencer_mock_insights(cls, campaign_influencer):
        inf = campaign_influencer.influencer
        brand_name = campaign_influencer.campaign.brand.name if campaign_influencer.campaign.brand else "the brand"
        
        return {
            "summary": f"Audience engagement for {inf.display_name} indicates healthy brand affinity. Positive sentiment is driven by the authenticity of the content and strong alignment with {brand_name}. Minor concerns are focused on price and execution feasibility.",
            "public_opinion": f"The general public perception of {inf.display_name} is highly favorable, looking forward to the collaboration.",
            "prediction": f"The campaign is predicted to achieve high brand relevance and positive sentiment lift for {inf.display_name}, with low risk to brand safety.",
            "top_positive_comments": [
                {"author": "user_1", "text": "This is going to be amazing!"},
                {"author": "user_2", "text": f"Excited for this collaboration."}
            ],
            "top_negative_comments": [
                {"author": "user_3", "text": "Hope this isn't just another generic sponsored ad."},
                {"author": "user_4", "text": "Price details?"}
            ],
            "positive_keywords": ["collaboration", "excitement", "authentic", "relevance"],
            "negative_keywords": ["sponsored", "pricing", "authenticity concerns"]
        }

    @classmethod
    def generate_execution_insights(cls, campaign):
        """
        Generates qualitative campaign execution performance analysis.
        Reads live comments on campaign tracked posts.
        """
        # Toggle check
        if campaign.workspace and not campaign.workspace.use_llm_sentiment_analysis:
            logger.info("LLM sentiment analysis disabled in workspace settings. Using mock execution insights.")
            return cls._get_execution_mock_insights(campaign)

        api_key = getattr(settings, 'DEEP_SEEK_SECRET', None)
        if not api_key:
            logger.warning("DEEP_SEEK_SECRET not configured. Using mock execution insights.")
            return cls._get_execution_mock_insights(campaign)

        posts = TrackedPost.objects.filter(campaign_inf__campaign=campaign)
        post_ids = [p.id for p in posts]
        
        # Fetch up to 150 live comments for analysis
        comments = Comment.objects.filter(tracked_post_id__in=post_ids).order_by('-created_at')[:150]
        
        all_comments_text = []
        for c in comments:
            inf_name = c.tracked_post.campaign_inf.influencer.display_name
            author = c.author_handle or 'user'
            all_comments_text.append(f"[{inf_name} - @{author}]: {c.text}")

        brand_name = campaign.brand.name if campaign.brand else "the brand"
        creators_list_str = ", ".join([ci.influencer.display_name for ci in campaign.campaign_influencers.all()])

        if not all_comments_text:
            logger.warning(f"No comments found in database for campaign {campaign.id} tracked posts.")
            comments_block = "No comments available in the database for the active posts in this campaign."
            prompt_instruction = (
                f"Note: Since no live comments were found in the database, perform your campaign execution performance analysis, "
                f"public opinion audit, and strategic next steps based on the campaign goal, the brand '{brand_name}', "
                f"and the active roster: {creators_list_str}."
            )
        else:
            comments_block = "\n".join(all_comments_text)
            prompt_instruction = "Based on the provided real active campaign comments, perform a campaign execution audit."

        prompt = f"""
You are an expert marketing auditor evaluating live comments for a campaign on Sentimentri.
The campaign goal is: "{campaign.goal or 'Brand Awareness'}"
The brand is: "{brand_name}"
The budget is: {campaign.budget} {campaign.currency}
The active lineup of creators is: {creators_list_str}

Here is the list of active comments from the audience of these creators (each comment is prefixed with their name):
---
{comments_block}
---

{prompt_instruction}

Return a JSON object with the following fields:
1. "summary": A detailed performance evaluation summary (2-3 paragraphs) explaining how the campaign executed, public feedback, engagement drivers, and overall resonance.
2. "public_opinion": A concise description (1-2 sentences) of the public reaction to the brand alignment and content delivery.
3. "next_steps": Recommended concrete next steps/optimizations for future phases or active content adjustments.
4. "positive_keywords": A list of up to 8 positive keywords or key phrases extracted from the comments.
5. "negative_keywords": A list of up to 8 negative friction keywords/concerns extracted from the comments.

Do not return anything except the raw JSON. Do not wrap it in markdown code blocks.
"""

        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}"
        }
        
        payload = {
            "model": "deepseek-chat",
            "messages": [
                {"role": "system", "content": "You are a professional marketing analyst who outputs valid JSON only."},
                {"role": "user", "content": prompt}
            ],
            "temperature": 0.2,
            "response_format": {"type": "json_object"}
        }

        try:
            response = requests.post("https://api.deepseek.com/chat/completions", headers=headers, json=payload, timeout=20)
            if response.status_code == 200:
                result = response.json()
                content = result['choices'][0]['message']['content'].strip()
                if content.startswith("```json"):
                    content = content[7:]
                if content.endswith("```"):
                    content = content[:-3]
                parsed_data = json.loads(content.strip())
                return parsed_data
            else:
                logger.error(f"DeepSeek API error: {response.status_code} - {response.text}")
                return cls._get_execution_mock_insights(campaign)
        except Exception as e:
            logger.error(f"Failed to generate LLM execution insights: {str(e)}")
            return cls._get_execution_mock_insights(campaign)

    @classmethod
    def generate_influencer_execution_insights(cls, campaign_influencer):
        """
        Generates qualitative execution performance analysis for a single influencer.
        Reads live comments on their campaign tracked posts.
        """
        campaign = campaign_influencer.campaign
        inf = campaign_influencer.influencer

        # Toggle check
        if campaign.workspace and not campaign.workspace.use_llm_sentiment_analysis:
            logger.info(f"LLM sentiment analysis disabled in workspace settings. Using mock execution insights for {inf.display_name}.")
            return cls._get_influencer_execution_mock_insights(campaign_influencer)

        api_key = getattr(settings, 'DEEP_SEEK_SECRET', None)
        if not api_key:
            logger.warning(f"DEEP_SEEK_SECRET not configured. Using mock execution insights for {inf.display_name}.")
            return cls._get_influencer_execution_mock_insights(campaign_influencer)

        posts = TrackedPost.objects.filter(campaign_inf=campaign_influencer)
        post_ids = [p.id for p in posts]
        
        # Fetch up to 50 live comments for this creator's posts
        comments = Comment.objects.filter(tracked_post_id__in=post_ids).order_by('-created_at')[:50]
        
        all_comments_text = []
        for c in comments:
            author = c.author_handle or 'user'
            all_comments_text.append(f"[{inf.display_name} - @{author}]: {c.text}")

        brand_name = campaign.brand.name if campaign.brand else "the brand"

        if not all_comments_text:
            logger.warning(f"No comments found in database for influencer {inf.display_name} campaign posts.")
            comments_block = f"No comments available in the database for the active posts of {inf.display_name} in this campaign."
            prompt_instruction = (
                f"Note: Since no live comments were found in the database, perform your execution performance analysis, "
                f"public opinion audit, and strategic next steps based on the campaign goal, the brand '{brand_name}', "
                f"and {inf.display_name}'s specific niche: {inf.niche or 'content creation'}."
            )
        else:
            comments_block = "\n".join(all_comments_text)
            prompt_instruction = f"Based on the provided real active campaign comments for {inf.display_name}, perform a creator execution audit."

        prompt = f"""
You are an expert marketing auditor evaluating live comments for a creator in a campaign on Sentimentri.
The campaign goal is: "{campaign.goal or 'Brand Awareness'}"
The brand is: "{brand_name}"
The budget is: {campaign.budget} {campaign.currency}
The creator being analyzed is: {inf.display_name} (Niche: {inf.niche or 'content creation'})

Here is the list of active comments from the audience on {inf.display_name}'s campaign content:
---
{comments_block}
---

{prompt_instruction}

Return a JSON object with the following fields:
1. "summary": A detailed performance evaluation summary (2-3 paragraphs) explaining how {inf.display_name} performed, public feedback, engagement drivers, and overall resonance.
2. "public_opinion": A concise description (1-2 sentences) of the public reaction to {inf.display_name}'s brand alignment and content delivery.
3. "next_steps": Recommended concrete next steps/optimizations for {inf.display_name}'s future campaign integrations.
4. "positive_keywords": A list of up to 8 positive keywords or key phrases extracted from the comments.
5. "negative_keywords": A list of up to 8 negative friction keywords/concerns extracted from the comments.

Do not return anything except the raw JSON. Do not wrap it in markdown code blocks.
"""

        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}"
        }
        
        payload = {
            "model": "deepseek-chat",
            "messages": [
                {"role": "system", "content": "You are a professional marketing analyst who outputs valid JSON only."},
                {"role": "user", "content": prompt}
            ],
            "temperature": 0.2,
            "response_format": {"type": "json_object"}
        }

        try:
            response = requests.post("https://api.deepseek.com/chat/completions", headers=headers, json=payload, timeout=20)
            if response.status_code == 200:
                result = response.json()
                content = result['choices'][0]['message']['content'].strip()
                if content.startswith("```json"):
                    content = content[7:]
                if content.endswith("```"):
                    content = content[:-3]
                parsed_data = json.loads(content.strip())
                return parsed_data
            else:
                logger.error(f"DeepSeek API error: {response.status_code} - {response.text}")
                return cls._get_influencer_execution_mock_insights(campaign_influencer)
        except Exception as e:
            logger.error(f"Failed to generate LLM execution insights for creator: {str(e)}")
            return cls._get_influencer_execution_mock_insights(campaign_influencer)

    @classmethod
    def _get_execution_mock_insights(cls, campaign):
        brand_name = campaign.brand.name if campaign.brand else "the brand"
        return {
            "summary": f"The campaign execution has shown high engagement. The audience is responding positive to the brand messaging of {brand_name}. Overall performance aligns with initial projections.",
            "public_opinion": "Public opinion is overwhelmingly positive, with audiences praising the creative integration.",
            "next_steps": "Continue with the scheduled content release and monitor comments for any emerging product questions.",
            "positive_keywords": ["exciting", "love it", "great work", "authentic"],
            "negative_keywords": ["ad", "sponsored", "pricing"]
        }

    @classmethod
    def _get_influencer_execution_mock_insights(cls, campaign_influencer):
        inf = campaign_influencer.influencer
        brand_name = campaign_influencer.campaign.brand.name if campaign_influencer.campaign.brand else "the brand"
        return {
            "summary": f"{inf.display_name}'s content execution has resonated well with their audience. Engagement metrics show strong alignment with {brand_name}.",
            "public_opinion": f"The response to {inf.display_name}'s post is positive and shows high trust in their endorsement.",
            "next_steps": f"Optimize future posts for {inf.display_name} by focusing on the most engaged content formats.",
            "positive_keywords": ["amazing", "perfect", "relatable", "gorgeous"],
            "negative_keywords": ["commercial", "sponsored ad"]
        }

