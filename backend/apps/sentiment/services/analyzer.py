import logging
import re
import nltk
from django.conf import settings

try:
    import emoji
    emoji_available = True
except ImportError:
    emoji_available = False

# Preemptively download vader lexicon
try:
    nltk.download('vader_lexicon', quiet=True)
    from nltk.sentiment.vader import SentimentIntensityAnalyzer
    vader_available = True
except Exception as e:
    vader_available = False
    vader_error = str(e)

logger = logging.getLogger(__name__)
from apps.sentiment.services.pidgin_lexicon import PidginSentimentAnalyzer



class SocialSentimentClassifier:
    """
    Pluggable RoBERTa classifier for social media sentiment.
    """
    def __init__(self):
        self.pipeline = None
        self.initialized = False

    def initialize_model(self):
        """Method to initialize the actual Hugging Face pipeline when needed."""
        try:
            from transformers import pipeline
            # Load fine-tuned RoBERTa for sentiment analysis
            self.pipeline = pipeline(
                "sentiment-analysis", 
                model="cardiffnlp/twitter-roberta-base-sentiment-latest",
                max_length=512,
                truncation=True
            )
            self.initialized = True
            logger.info("RoBERTa model loaded successfully.")
        except Exception as e:
            logger.warning(f"Could not load Hugging Face transformers: {str(e)}. Running in Mock mode.")
            self.initialized = False

    def predict(self, text):
        """Runs prediction. Falls back to keyword rules if model is not loaded."""
        if not self.initialized:
            # Re-try initialization once
            self.initialize_model()

        if self.initialized and self.pipeline:
            try:
                results = self.pipeline(text)
                # Format: [{'label': 'positive', 'score': 0.99}]
                label = results[0]['label'].lower()
                score = results[0]['score']
                
                if label == 'positive':
                    sentiment = 'POS'
                elif label == 'negative':
                    sentiment = 'NEG'
                else:
                    sentiment = 'NEU'
                return sentiment, score
            except Exception as e:
                logger.error(f"RoBERTa prediction failed: {str(e)}")

        # Fallback Mock / Rule logic for ambiguous comments
        # Looking for ambiguous patterns
        text_lower = text.lower()
        pos_words = ['love', 'good', 'great', 'awesome', 'nice', 'yes', 'amazing', 'happy', 'excited']
        neg_words = ['bad', 'hate', 'worse', 'sad', 'angry', 'no', 'disappointed', 'terrible', 'worst']

        pos_count = sum(1 for w in pos_words if w in text_lower)
        neg_count = sum(1 for w in neg_words if w in text_lower)

        if pos_count > neg_count:
            return 'POS', 0.72
        elif neg_count > pos_count:
            return 'NEG', 0.75
        else:
            return 'NEU', 0.65


class SentimentAnalyzer:
    def __init__(self):
        if vader_available:
            self.sia = SentimentIntensityAnalyzer()
        else:
            self.sia = None
            logger.error(f"VADER Lexicon is not available: {vader_error}")
        
        self.social_model = SocialSentimentClassifier()

    def clean_text(self, text):
        """Cleans usernames, links and excessive spaces from comments."""
        if not text:
            return ""
        # Convert emojis to text
        if emoji_available:
            try:
                text = emoji.demojize(text, delimiters=(" ", " "))
            except Exception:
                pass
        # Remove URLs
        text = re.sub(r'https?://\S+|www\.\S+', '', text)
        # Remove Mentions (@username)
        text = re.sub(r'@\w+', '', text)
        # Clean extra spaces
        text = re.sub(r'\s+', ' ', text).strip()
        return text

    def analyze_comment(self, text):
        """
        Runs the full sentiment analysis pipeline:
        1. Preprocessing
        2. VADER prediction
        3. Confidence check (threshold = 0.60)
        4. DistilBERT routing if confidence is low
        """
        cleaned = self.clean_text(text)
        if not cleaned:
            return 'NEU', 1.0

        # 0. Check Nigerian Pidgin expressions first
        pidgin_result = PidginSentimentAnalyzer.analyze(cleaned)
        if pidgin_result:
            logger.debug(f"Pidgin lexicon matched ({pidgin_result[0]}, confidence={pidgin_result[1]:.2f}) for: '{cleaned}'")
            return pidgin_result

        # Fallback if VADER fails to load
        if not self.sia:
            return self.social_model.predict(cleaned)

        # 1. Run VADER
        scores = self.sia.polarity_scores(cleaned)
        compound = scores['compound']
        
        # Absolute compound represents VADER's rule confidence
        confidence = abs(compound)

        # Classify based on compound
        if compound >= 0.05:
            vader_sentiment = 'POS'
        elif compound <= -0.05:
            vader_sentiment = 'NEG'
        else:
            vader_sentiment = 'NEU'

        # 2. Confidence check (threshold = 0.6)
        if confidence >= 0.60:
            logger.debug(f"High VADER confidence ({confidence:.2f}) for: '{cleaned}'")
            return vader_sentiment, confidence
        else:
            # 3. Route to RoBERTa if VADER confidence is low
            logger.debug(f"Low VADER confidence ({confidence:.2f}) for: '{cleaned}'. Routing to RoBERTa.")
            db_sentiment, db_confidence = self.social_model.predict(cleaned)
            return db_sentiment, db_confidence
