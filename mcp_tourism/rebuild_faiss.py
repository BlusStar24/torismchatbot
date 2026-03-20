#!/usr/bin/env python3
"""
Script to rebuild FAISS index
Run this after fixing embedding client issues
"""
import os
import sys

# Add parent directory to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from core.faiss_indexer import FAISSNodeIndexer

def main():
    print("🔄 Rebuilding FAISS index...")
    
    indexer = FAISSNodeIndexer(
        data_path="neo4j_query_table_data_2025-12-5.json",
        index_path="data/faiss_nodes.index",
        metadata_path="data/faiss_metadata.pkl"
    )
    
    # Force rebuild
    indexer.build_index(force_rebuild=True)
    
    print("\n✅ FAISS index rebuilt successfully!")
    
    # Test search
    print("\n🧪 Testing search...")
    test_queries = [
        "địa điểm du lịch ở Kiên Giang",
        "Nhà Thờ Đức Bà",
        "lễ hội tháng 3"
    ]
    
    for query in test_queries:
        print(f"\n📝 Query: {query}")
        results = indexer.search(query, top_k=3)
        for node, score in results:
            name = node["props"].get("name", "N/A")
            labels = node["labels"]
            print(f"  - [{', '.join(labels)}] {name} (score: {score:.3f})")

if __name__ == "__main__":
    main()
