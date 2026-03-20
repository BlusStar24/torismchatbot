"""
FAISS Indexer for Neo4j Nodes
Indexes all nodes from neo4j_query_table_data JSON for semantic search
"""
import json
import os
import pickle
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import faiss
import numpy as np

# Import embedding client (API-based, no PyTorch!)
try:
    from core.embedding_client import get_embedding_client
    USE_API_EMBEDDING = True
except ImportError:
    from sentence_transformers import SentenceTransformer
    USE_API_EMBEDDING = False

DEFAULT_MODEL = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
FALLBACK_MODEL = "sentence-transformers/all-MiniLM-L6-v2"


class FAISSNodeIndexer:
    """Index và search nodes từ Neo4j data sử dụng FAISS"""
    
    def __init__(
        self,
        data_path: str = "neo4j_query_table_data_2025-12-5.json",
        index_path: str = "data/faiss_nodes.index",
        metadata_path: str = "data/faiss_metadata.pkl",
        model_name: str = None,
        use_api: bool = True
    ):
        self.data_path = Path(data_path)
        self.index_path = Path(index_path)
        self.metadata_path = Path(metadata_path)
        self.embedding_available = False  # Track if embedding is working
        
        if use_api and USE_API_EMBEDDING:
            print("🔄 Using API-based embedding (LLaMA4 worker, no PyTorch needed!)")
            try:
                self.model = get_embedding_client("llama4")
                self.embedding_available = True
            except Exception as e:
                print(f"⚠️ LLaMA4 embedding failed: {e}")
                # Don't raise - allow fallback to direct Neo4j queries
                self.model = None
                self.embedding_available = False
                print("⚠️ [FAISS] No embedding API available - will use direct Neo4j fallback")
            self.use_api = True
        else:
            print("🔄 Using local embedding model (requires PyTorch)")
            model_name = model_name or DEFAULT_MODEL
            try:
                self.model = SentenceTransformer(model_name)
                self.embedding_available = True
            except Exception as e:
                print(f"⚠️ Failed to load {model_name}, using fallback: {e}")
                try:
                    self.model = SentenceTransformer(FALLBACK_MODEL)
                    self.embedding_available = True
                except Exception as e2:
                    print(f"⚠️ Fallback model also failed: {e2}")
                    self.model = None
                    self.embedding_available = False
            self.use_api = False
        
        self.dimension = self.model.get_sentence_embedding_dimension() if self.model else 768
        self.index: Optional[faiss.IndexFlatIP] = None
        self.metadata: List[Dict] = []

    def _create_searchable_text(self, node: Dict) -> str:
        """Tạo text để embedding từ node data"""
        labels = node.get("labels", [])
        props = node.get("props", {})
        parts = []
        
        if labels:
            parts.append(f"Loại: {', '.join(labels)}")
        
        name = props.get("name") or props.get("title") or ""
        if name:
            parts.append(f"Tên: {name}")
        
        desc = props.get("description") or ""
        if desc:
            parts.append(f"Mô tả: {desc}")
        
        category = props.get("category") or props.get("type") or ""
        if category:
            parts.append(f"Phân loại: {category}")
        
        address = props.get("address") or ""
        address_new = props.get("address_new") or ""
        if address:
            parts.append(f"Địa chỉ: {address}")
        if address_new and address_new.strip() and address_new.strip() != address.strip():
            parts.append(f"Địa chỉ mới: {address_new}")
        
        for key in ["cuisine", "stars", "priceRange", "month", "isoCode"]:
            if key in props and props[key]:
                parts.append(f"{key}: {props[key]}")
        
        return " | ".join(parts)
    
    def build_index(self, force_rebuild: bool = False) -> None:
        """Build FAISS index từ Neo4j data JSON"""
        if not force_rebuild and self.index_path.exists() and self.metadata_path.exists():
            print("✅ FAISS index đã tồn tại, loading...")
            self.load_index()
            return
        
        print(f"🔨 Building FAISS index từ {self.data_path}...")
        
        if not self.data_path.exists():
            raise FileNotFoundError(f"Data file not found: {self.data_path}")
        
        with open(self.data_path, "r", encoding="utf-8") as f:
            nodes = json.load(f)
        
        print(f"📊 Loaded {len(nodes)} nodes")
        
        texts = []
        metadata = []
        
        for node in nodes:
            text = self._create_searchable_text(node)
            if not text.strip():
                continue
            texts.append(text)
            metadata.append({
                "internal_id": node.get("internal_id"),
                "labels": node.get("labels", []),
                "props": node.get("props", {}),
                "searchable_text": text
            })
        
        print(f"🧠 Creating embeddings for {len(texts)} nodes...")
        embeddings = self.model.encode(texts, show_progress_bar=True, normalize_embeddings=True)
        
        self.index = faiss.IndexFlatIP(self.dimension)
        self.index.add(embeddings.astype('float32'))
        self.metadata = metadata
        
        self.save_index()
        print(f"✅ FAISS index built: {len(metadata)} nodes indexed")
    
    def save_index(self) -> None:
        """Save FAISS index và metadata"""
        self.index_path.parent.mkdir(parents=True, exist_ok=True)
        faiss.write_index(self.index, str(self.index_path))
        with open(self.metadata_path, "wb") as f:
            pickle.dump(self.metadata, f)
        print(f"💾 Saved index to {self.index_path}")
    
    def load_index(self) -> None:
        """Load FAISS index và metadata"""
        if not self.index_path.exists():
            raise FileNotFoundError(f"Index not found: {self.index_path}")
        self.index = faiss.read_index(str(self.index_path))
        with open(self.metadata_path, "rb") as f:
            self.metadata = pickle.load(f)
        print(f"✅ Loaded FAISS index: {len(self.metadata)} nodes")
    
    def search(self, query: str, top_k: int = 10, label_filter: Optional[List[str]] = None) -> List[Tuple[Dict, float]]:
        """Tìm kiếm nodes liên quan đến query"""
        if self.index is None:
            self.load_index()
        
        query_embedding = self.model.encode([query], normalize_embeddings=True).astype('float32')
        
        # Check if embedding is valid (not all zeros)
        if np.allclose(query_embedding, 0):
            print(f"⚠️ [FAISS] Query embedding is zero vector, embedding API may have failed")
            # Return empty results instead of meaningless zero-score results
            return []
        
        scores, indices = self.index.search(query_embedding, top_k)
        
        results = []
        for idx, score in zip(indices[0], scores[0]):
            if idx < 0 or idx >= len(self.metadata):
                continue
            node = self.metadata[idx]
            if label_filter and not any(label in node["labels"] for label in label_filter):
                continue
            results.append((node, float(score)))
        
        # Log warning if all scores are zero (indicates index may have zero vectors)
        if results and all(score == 0.0 for _, score in results):
            print(f"⚠️ [FAISS] All scores are 0.0, index may need rebuilding")
        
        return results
    
    def search_by_label(self, query: str, label: str, top_k: int = 5) -> List[Tuple[Dict, float]]:
        """Tìm kiếm nodes theo label cụ thể"""
        return self.search(query, top_k=top_k * 2, label_filter=[label])[:top_k]


_indexer: Optional[FAISSNodeIndexer] = None

def get_indexer(force_rebuild: bool = False) -> FAISSNodeIndexer:
    """Get or create global FAISS indexer"""
    global _indexer
    if _indexer is None or force_rebuild:
        _indexer = FAISSNodeIndexer()
        try:
            if force_rebuild:
                print("🔄 Force rebuilding FAISS index...")
                _indexer.build_index(force_rebuild=True)
            else:
                _indexer.load_index()
        except FileNotFoundError:
            print("⚠️ FAISS index chưa tồn tại, building...")
            _indexer.build_index()
    return _indexer


def rebuild_index():
    """Rebuild FAISS index (useful when embedding model changes)"""
    global _indexer
    _indexer = None
    return get_indexer(force_rebuild=True)
