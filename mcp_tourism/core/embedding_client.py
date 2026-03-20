"""
API-based Embedding Client
Supports multiple embedding APIs without requiring PyTorch
"""
import os
import requests
from typing import Any, List, Optional, Union
import numpy as np

from core.config import settings


class EmbeddingClient:
    """Base embedding client"""
    
    def encode(
        self,
        texts: Union[str, List[str]],
        normalize_embeddings: bool = True,
        show_progress_bar: bool = False
    ) -> np.ndarray:
        """Encode texts to embeddings"""
        raise NotImplementedError
    
    def get_sentence_embedding_dimension(self) -> int:
        """Get embedding dimension"""
        raise NotImplementedError


class GeminiEmbeddingClient(EmbeddingClient):
    """
    Gemini Embedding API Client
    Uses Google's text-embedding-004 model
    """
    
    def __init__(self):
        self.api_key = settings.GOOGLE_API_KEY
        if not self.api_key:
            raise ValueError("GOOGLE_API_KEY not found in environment")
        
        self.model = "text-embedding-004"
        self.dimension = 768
        self.base_url = "https://generativelanguage.googleapis.com/v1beta/models"
    
    def encode(
        self,
        texts: Union[str, List[str]],
        normalize_embeddings: bool = True,
        show_progress_bar: bool = False
    ) -> np.ndarray:
        """Encode texts using Gemini API"""
        if isinstance(texts, str):
            texts = [texts]
        
        embeddings = []
        
        # Process in batches (Gemini supports batch)
        batch_size = 100
        for i in range(0, len(texts), batch_size):
            batch = texts[i:i + batch_size]
            
            if show_progress_bar:
                print(f"  Processing batch {i//batch_size + 1}/{(len(texts)-1)//batch_size + 1}...")
            
            batch_embeddings = self._encode_batch(batch)
            embeddings.extend(batch_embeddings)
        
        embeddings = np.array(embeddings, dtype=np.float32)
        
        # Normalize if requested
        if normalize_embeddings:
            norms = np.linalg.norm(embeddings, axis=1, keepdims=True)
            embeddings = embeddings / (norms + 1e-8)
        
        return embeddings
    
    def _encode_batch(self, texts: List[str]) -> List[List[float]]:
        """Encode a batch of texts"""
        url = f"{self.base_url}/{self.model}:batchEmbedContents"
        
        payload = {
            "requests": [
                {
                    "model": f"models/{self.model}",
                    "content": {"parts": [{"text": text}]}
                }
                for text in texts
            ]
        }
        
        try:
            response = requests.post(
                url,
                params={"key": self.api_key},
                json=payload,
                timeout=30
            )
            response.raise_for_status()
            
            data = response.json()
            embeddings = [
                item["values"]
                for item in data.get("embeddings", [])
            ]
            
            return embeddings
            
        except Exception as e:
            print(f"❌ Gemini embedding error: {e}")
            # Return zero vectors as fallback
            return [[0.0] * self.dimension for _ in texts]
    
    def get_sentence_embedding_dimension(self) -> int:
        return self.dimension


class LLaMA4EmbeddingClient(EmbeddingClient):
    """
    LLaMA4 Embedding API Client
    Uses custom LLaMA4 embedding endpoint
    """
    
    def __init__(self):
        self.embed_url = settings.LLAMA4_EMBED_URL
        if not self.embed_url:
            raise ValueError("LLAMA4_EMBED_URL not found in environment")
        
        self.dimension = 768  # Adjust based on actual model
        self._api_working = None  # Cache API status
    
    def encode(
        self,
        texts: Union[str, List[str]],
        normalize_embeddings: bool = True,
        show_progress_bar: bool = False
    ) -> np.ndarray:
        """Encode texts using LLaMA4 API"""
        if isinstance(texts, str):
            texts = [texts]
        
        embeddings = []
        failed_count = 0
        
        for i, text in enumerate(texts):
            if show_progress_bar and i % 10 == 0:
                print(f"  Processing {i+1}/{len(texts)}...")
            
            embedding = self._encode_single(text)
            embeddings.append(embedding)
            
            # Track failures
            if all(v == 0.0 for v in embedding):
                failed_count += 1
        
        # Log warning if many failures
        if failed_count > 0:
            print(f"⚠️ [LLaMA4] {failed_count}/{len(texts)} embeddings failed (returned zero vectors)")
        
        embeddings = np.array(embeddings, dtype=np.float32)
        
        # Normalize if requested
        if normalize_embeddings:
            norms = np.linalg.norm(embeddings, axis=1, keepdims=True)
            embeddings = embeddings / (norms + 1e-8)
        
        return embeddings
    
    def _encode_single(self, text: str, retries: int = 3) -> List[float]:
        """Encode single text with retry logic"""
        # Skip if API already known to be down
        if self._api_working is False:
            return [0.0] * self.dimension
        
        for attempt in range(retries):
            try:
                response = requests.post(
                    self.embed_url,
                    json={"text": text},
                    timeout=15,  # Reduced timeout for faster fallback
                    headers={"Content-Type": "application/json"}
                )
                response.raise_for_status()
                
                data = response.json()
                embedding = self._extract_embedding_vector(data)
                
                if not embedding:
                    print(f"⚠️ [LLaMA4] Empty embedding response: {data}")
                    return [0.0] * self.dimension
                
                # Validate embedding dimension
                if len(embedding) != self.dimension:
                    # Auto-adjust dimension if different
                    self.dimension = len(embedding)
                    print(f"ℹ️ [LLaMA4] Adjusted dimension to {self.dimension}")
                
                self._api_working = True
                return embedding
                
            except requests.exceptions.Timeout:
                if attempt < retries - 1:
                    print(f"⚠️ [LLaMA4] Timeout, retry {attempt + 1}/{retries}...")
                    import time
                    time.sleep(0.5)
                else:
                    print(f"❌ [LLaMA4] Timeout after {retries} retries")
                    self._api_working = False
                    return [0.0] * self.dimension
                    
            except requests.exceptions.RequestException as e:
                if attempt < retries - 1:
                    print(f"⚠️ [LLaMA4] Request error, retry {attempt + 1}/{retries}: {e}")
                    import time
                    time.sleep(0.5)
                else:
                    print(f"❌ [LLaMA4] Request failed after {retries} retries: {e}")
                    self._api_working = False
                    return [0.0] * self.dimension
                    
            except Exception as e:
                print(f"❌ [LLaMA4] Unexpected error: {e}")
                return [0.0] * self.dimension
        
        return [0.0] * self.dimension

    def _extract_embedding_vector(self, payload: Any) -> Optional[List[float]]:
        """Normalize various API response formats into a flat embedding list."""
        if payload is None:
            return None

        # Direct list of floats
        if isinstance(payload, list):
            if payload and all(isinstance(v, (int, float)) for v in payload):
                return payload

            # Handle list-wrapping cases (e.g., [{"embedding": [...] }])
            for item in payload:
                vector = self._extract_embedding_vector(item)
                if vector:
                    return vector
            return None

        if isinstance(payload, dict):
            # Direct keys first
            for key in ("embedding", "embeddings", "vector", "values"):
                if key in payload:
                    vector = self._extract_embedding_vector(payload[key])
                    if vector:
                        return vector

            # Common wrapper keys
            for key in ("data", "result", "results", "output"):
                if key in payload:
                    vector = self._extract_embedding_vector(payload[key])
                    if vector:
                        return vector

        return None
    
    def get_sentence_embedding_dimension(self) -> int:
        return self.dimension
    
    def is_working(self) -> bool:
        """Check if API is working"""
        return self._api_working is not False


def get_embedding_client(provider: str = "llama4") -> EmbeddingClient:
    """
    Get embedding client by provider
    
    Args:
        provider: "gemini" or "llama4"
    """
    if provider == "gemini":
        return GeminiEmbeddingClient()
    elif provider == "llama4":
        return LLaMA4EmbeddingClient()
    else:
        raise ValueError(f"Unknown embedding provider: {provider}")


# ============================================================
# Legacy compatibility functions
# ============================================================
_default_client = None

def get_embedding(text: str, provider: str = "llama4") -> np.ndarray:
    """
    Legacy function for backward compatibility
    Get embedding for a single text
    Returns numpy array for compatibility with existing code
    Default to llama4 provider
    """
    global _default_client
    if _default_client is None:
        try:
            _default_client = get_embedding_client(provider)
        except ValueError as e:
            # Fallback: return zero vector if API key not available
            print(f"⚠️ Embedding client init failed: {e}, using zero vector")
            return np.array([0.0] * 768, dtype=np.float32)
    
    embeddings = _default_client.encode([text], normalize_embeddings=True)
    return embeddings[0]


def cosine_sim(vec1: List[float], vec2: List[float]) -> float:
    """
    Legacy function for backward compatibility
    Calculate cosine similarity between two vectors
    """
    v1 = np.array(vec1)
    v2 = np.array(vec2)
    
    dot_product = np.dot(v1, v2)
    norm1 = np.linalg.norm(v1)
    norm2 = np.linalg.norm(v2)
    
    if norm1 == 0 or norm2 == 0:
        return 0.0
    
    return float(dot_product / (norm1 * norm2))


if __name__ == "__main__":
    # Test embedding client
    print("Testing Gemini Embedding Client...")
    
    client = get_embedding_client("gemini")
    
    test_texts = [
        "Nhà Thờ Đức Bà là biểu tượng kiến trúc của TP.HCM",
        "Hồ Hoàn Kiếm nằm ở trung tâm Hà Nội",
        "Bà Nà Hills là khu du lịch nổi tiếng ở Đà Nẵng"
    ]
    
    print(f"\nEncoding {len(test_texts)} texts...")
    embeddings = client.encode(test_texts, show_progress_bar=True)
    
    print(f"\n✅ Embeddings shape: {embeddings.shape}")
    print(f"✅ Dimension: {client.get_sentence_embedding_dimension()}")
    print(f"✅ Sample embedding (first 10 dims): {embeddings[0][:10]}")
    
    # Test similarity
    from numpy.linalg import norm
    
    def cosine_similarity(a, b):
        return np.dot(a, b) / (norm(a) * norm(b))
    
    print(f"\n📊 Similarity matrix:")
    for i, text_i in enumerate(test_texts):
        for j, text_j in enumerate(test_texts):
            sim = cosine_similarity(embeddings[i], embeddings[j])
            print(f"  [{i}] vs [{j}]: {sim:.3f}")
