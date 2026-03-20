# ================================================================
# core/tool_router.py (v4.1 – no reasoning)
# 💡 Smart detect tool + Semantic reasoning integration
# - Stage 2 Semantic Parser (LLaMA4)
# - Fallback cosine similarity + keyword boost
# ================================================================
import os, json, sys
import numpy as np
sys.path.append(os.path.dirname(os.path.dirname(__file__)))

from core.embedding_client import get_embedding, cosine_sim

# ================================================================
# 🧠 Import Stage 2 Semantic Parser
# ================================================================
try:
    from routes.stages.stage_2_semantic import parse_subintents
    HAS_SEMANTIC = True
    print("✅ Stage 2 Semantic Parser integrated.")
except Exception as e:
    print(f"⚠️ Semantic parser not available: {e}")
    HAS_SEMANTIC = False

# ================================================================
# 🧠 Tool definitions
# ================================================================
tool_desc = {
    "festival": "Lễ hội, sự kiện văn hóa theo tháng hoặc địa phương.",
    "activity": "Hoạt động du lịch, vui chơi, tham quan, giải trí, làm gì ở đâu.",
    "nearby": "Tìm kiếm các địa điểm gần một vị trí cụ thể hoặc gần điểm du lịch khác.",
    "recommend": "Gợi ý khách sạn, nhà hàng, tour, địa điểm nổi bật cho du khách.",
    "distance": "Tính khoảng cách đường bộ giữa 2 địa điểm, từ A đến B bao xa, mất bao lâu.",
    "ask": "Câu hỏi chung về du lịch Việt Nam, vùng miền, địa điểm, văn hóa.",
    "small_talk": "Hội thoại xã giao: chào hỏi, cảm ơn, tạm biệt, chúc, hỏi thăm..."
}

tool_keywords = {
    "festival": ["lễ hội", "tết", "festival", "sự kiện", "tháng"],
    "activity": ["hoạt động", "chơi", "làm gì", "trải nghiệm", "tham quan", "giải trí"],
    "nearby": ["gần", "lân cận", "xung quanh", "gần đây"],
    "recommend": ["gợi ý", "đề xuất", "nên đi đâu", "tour", "khách sạn", "ăn uống", "ẩm thực"],
    "distance": ["khoảng cách", "cách", "bao xa", "xa không", "đi từ", "đến", "km", "kilomet", "mất bao lâu"],
    "ask": ["du lịch", "vùng miền", "tỉnh", "địa điểm", "văn hóa"],
    "small_talk": ["xin chào", "hi", "hello", "hey", "cảm ơn", "bye", "tạm biệt", "chúc"]
}

EMB_PATH = "core/tool_embeddings.json"
CONFIDENCE_THRESHOLD = 0.75
COMBINE_THRESHOLD = 0.70
COMBINE_MARGIN = 0.03

# ================================================================
# 🔹 Load or create embeddings
# ================================================================
def build_or_load_embeddings():
    if os.path.exists(EMB_PATH):
        with open(EMB_PATH, "r", encoding="utf-8") as f:
            data = json.load(f)
            tool_embeddings = {k: np.array(v) for k, v in data.items()}
        print(f"✅ Loaded embeddings: {list(tool_embeddings.keys())}")
    else:
        print("🚀 Creating embeddings...")
        tool_embeddings = {}
        for k, v in tool_desc.items():
            emb = get_embedding(v).tolist()
            tool_embeddings[k] = emb
        with open(EMB_PATH, "w", encoding="utf-8") as f:
            json.dump(tool_embeddings, f, ensure_ascii=False, indent=2)
        print("✅ Saved new embedding cache.")
    return {k: np.array(v) for k, v in tool_embeddings.items()}

tool_embeddings = build_or_load_embeddings()

# ================================================================
# 🔑 Keyword-based detection (fallback when LLM fails)
# ================================================================
def _detect_by_keywords(question: str) -> str:
    """
    Simple keyword-based tool detection.
    Returns tool name or None if no strong match.
    """
    import re
    q_lower = question.lower()
    
    # Priority order matters - check more specific patterns first
    
    # Distance queries
    distance_patterns = ["bao xa", "khoảng cách", "từ.*đến", "đi từ", "cách.*km", "mất bao lâu"]
    for p in distance_patterns:
        if ".*" in p:
            if re.search(p, q_lower):
                return "distance"
        elif p in q_lower:
            return "distance"
    
    # Nearby queries - IMPROVED patterns
    nearby_patterns = [
        "gần", "lân cận", "xung quanh", "quanh đây", "quanh",
        "có gì.*gần", "gần.*có gì",  # "có gì gần X" or "gần X có gì"
        "xung quanh.*có", "có.*xung quanh",  # "xung quanh X có gì"
        "quanh.*có gì", "có gì.*quanh"  # variations
    ]
    for p in nearby_patterns:
        if ".*" in p:
            if re.search(p, q_lower):
                return "nearby"
        elif p in q_lower:
            return "nearby"
    
    # Recommend queries - check BEFORE activity (ăn uống, nghỉ ngơi are recommend)
    recommend_patterns = [
        "gợi ý", "đề xuất", "nên đi", "khách sạn", "nhà hàng", "tour",
        "ăn uống", "nghỉ ngơi", "ở đâu.*ngon", "quán ăn", "resort", "homestay",
        "ăn gì", "ngủ đâu", "ở đâu.*tốt"
    ]
    for p in recommend_patterns:
        if ".*" in p:
            if re.search(p, q_lower):
                return "recommend"
        elif p in q_lower:
            return "recommend"
    
    # Festival queries
    if any(kw in q_lower for kw in ["lễ hội", "festival", "sự kiện", "tết"]):
        return "festival"
    
    # Activity queries
    if any(kw in q_lower for kw in ["hoạt động", "làm gì", "chơi gì", "trải nghiệm", "vui chơi"]):
        return "activity"
    
    # Small talk
    if any(kw in q_lower for kw in ["xin chào", "hi", "hello", "cảm ơn", "bye", "tạm biệt", "chào"]):
        return "small_talk"
    
    # General tourism questions - check for location mentions
    tourism_keywords = ["du lịch", "địa điểm", "tham quan", "đi đâu", "ở đâu", "có gì"]
    if any(kw in q_lower for kw in tourism_keywords):
        return "ask"
    
    return None


# ================================================================
# ⚡ Boost with keywords
# ================================================================
def boost_with_keywords(question: str, scores: dict) -> dict:
    q_lower = question.lower()
    boosted = scores.copy()
    for tool, keywords in tool_keywords.items():
        count = sum(1 for kw in keywords if kw in q_lower)
        if count > 0:
            boost = 0.1 * count
            boosted[tool] = min(scores.get(tool, 0) + boost, 1.0)
            print(f"🔍 [BOOST] {tool}: +{boost:.2f} ({count} match)")
    return boosted

# ================================================================
# 🔹 Follow-up question detection
# ================================================================
FOLLOWUP_PATTERNS = [
    "còn gì nữa", "còn gợi ý", "còn địa điểm", "còn chỗ nào",
    "gợi ý thêm", "chi tiết hơn", "nữa không", "thêm địa điểm",
    "còn đâu nữa", "có gì khác", "thêm thông tin", "kể thêm",
    "nói thêm", "giới thiệu thêm", "còn không", "hết chưa"
]

def _is_followup_question(question: str) -> bool:
    """Check if question is a follow-up asking for more info"""
    q_lower = question.lower().strip()
    return any(pattern in q_lower for pattern in FOLLOWUP_PATTERNS)


# ================================================================
# 🚀 Detect tool (no LLaMA reasoning)
# ================================================================
def detect_tool_by_gemini(question: str):
    if not question.strip():
        return {"mode": "clarify", "clarify_question": "Bạn muốn hỏi về du lịch gì ạ? (Lễ hội, hoạt động, gợi ý...)"}

    print("\n================= 🧭 DETECT START =================")
    print(f"🗣️ Question: {question}")
    
    # 🔹 Check for follow-up questions first
    if _is_followup_question(question):
        print("🔄 [FOLLOWUP] Detected follow-up question, using 'recommend' tool")
        return {
            "mode": "single",
            "tools": ["recommend"],
            "reasoning": "Câu hỏi follow-up yêu cầu thêm thông tin → dùng recommend",
            "scores": {"recommend": 0.9},
            "is_followup": True
        }

    # 🔑 PRIORITY 1: Keyword-based detection (ALWAYS check first - most reliable)
    keyword_tool = _detect_by_keywords(question)
    if keyword_tool:
        print(f"🔑 [Keyword] Detected tool: {keyword_tool}")
        return {
            "mode": "single",
            "tools": [keyword_tool],
            "reasoning": f"Phát hiện từ khóa → Chọn tool {keyword_tool}.",
            "scores": {keyword_tool: 0.95}
        }

    # 🧠 2️⃣ Stage 2 Semantic detection (only if keyword failed)
    semantic_success = False
    if HAS_SEMANTIC:
        try:
            semantic = parse_subintents(question)
            subgoals = semantic.get("subgoals", [])
            
            # Only use semantic if we got valid subgoals
            if subgoals and all(s.get("type") for s in subgoals):
                semantic_success = True
                if len(subgoals) > 1:
                    tools_from_semantic = [s["type"] for s in subgoals]
                    print(f"🧩 [Semantic] Multi-subgoal → {tools_from_semantic}")
                    reasoning = f"Phân tích semantic → Câu hỏi gồm nhiều mục tiêu: {', '.join(tools_from_semantic)}."
                    return {
                        "mode": "combine",
                        "tools": tools_from_semantic,
                        "reasoning": reasoning,
                        "scores": {},
                        "semantic_root": semantic.get("root_goal", ""),
                        "semantic_subgoals": subgoals,
                        "semantic_timestamp": semantic.get("timestamp", "")
                    }

                elif subgoals:
                    tool = subgoals[0]["type"]
                    reasoning = f"Phân tích semantic → Chọn tool {tool}."
                    return {
                        "mode": "single",
                        "tools": [tool],
                        "reasoning": reasoning,
                        "scores": {},
                        "semantic_root": semantic.get("root_goal", ""),
                        "semantic_subgoals": subgoals,
                        "semantic_timestamp": semantic.get("timestamp", "")
                    }
            else:
                print("⚠️ Stage 2 returned empty subgoals, fallback to cosine detection")

        except Exception as e:
            print(f"⚠️ Stage 2 semantic parse failed: {e}")

    # 🧩 3️⃣ Small talk detection
    small_talk_detected = any(kw in question.lower() for kw in tool_keywords["small_talk"])
    if small_talk_detected:
        print("💬 [NOTICE] Small talk detected — có thể combine thêm sau.")

    # 🧮 4️⃣ Cosine detect fallback
    try:
        q_emb = get_embedding(question)
        scores = {tool: cosine_sim(q_emb, emb) for tool, emb in tool_embeddings.items()}
        boosted = boost_with_keywords(question, scores)
        print(f"📊 Raw Scores: {scores}")
        print(f"🚀 Boosted Scores: {boosted}")
    except Exception as e:
        print(f"⚠️ Embedding failed: {e}, using keyword boost only")
        scores = {tool: 0.0 for tool in tool_embeddings.keys()}
        boosted = boost_with_keywords(question, scores)
        print(f"🚀 Boosted Scores (keyword only): {boosted}")

    sorted_tools = sorted(boosted.items(), key=lambda x: x[1], reverse=True)
    best_tool, best_score = sorted_tools[0]
    second_tool, second_score = sorted_tools[1] if len(sorted_tools) > 1 else ("ask", 0)

    mode, selected_tools = "clarify", []

    # 🔧 IMPROVED: Lower threshold when embedding fails (all scores near 0)
    # If best score is from keyword boost only (0.1-0.3 range), accept it
    effective_threshold = CONFIDENCE_THRESHOLD
    if all(scores.get(t, 0) < 0.1 for t in scores):
        # Embedding likely failed, use lower threshold for keyword-boosted scores
        effective_threshold = 0.05
        print(f"⚠️ Embedding scores near zero, lowering threshold to {effective_threshold}")

    if len(sorted_tools) >= 2 and (best_score - second_score) < COMBINE_MARGIN and best_score > COMBINE_THRESHOLD:
        selected_tools = [best_tool, second_tool]
        mode = "combine"
        print(f"🔗 [MODE] Combine → {selected_tools}")
    elif best_score >= effective_threshold:
        selected_tools = [best_tool]
        mode = "single"
        print(f"✅ [MODE] Single → {best_tool} ({best_score:.2f})")
    else:
        # 🔧 FINAL FALLBACK: If question looks like tourism, use 'ask' instead of clarify
        q_lower = question.lower()
        tourism_hints = ["ở đâu", "có gì", "làm gì", "đi đâu", "tham quan", "du lịch", "địa điểm"]
        if any(hint in q_lower for hint in tourism_hints):
            print("🔧 [FALLBACK] Question looks like tourism, using 'ask' tool")
            return {
                "mode": "single",
                "tools": ["ask"],
                "reasoning": "Fallback: Câu hỏi có vẻ liên quan du lịch → dùng ask.",
                "scores": boosted
            }
        
        print("❓ [MODE] Clarify (low confidence)")
        return {"mode": "clarify", "clarify_question": "Bạn muốn hỏi về lễ hội, hoạt động hay địa điểm cụ thể ạ?", "scores": boosted}

    # 💬 Add small talk if detected
    if small_talk_detected and "small_talk" not in selected_tools:
        selected_tools.insert(0, "small_talk")
        if mode == "single":
            mode = "combine"
        print(f"💬 [ADD] small_talk + {selected_tools[1:]}")

    # ✅ Reasoning simple text (no LLaMA)
    reasoning = f"Suy luận: Câu hỏi liên quan đến {', '.join(selected_tools)}."

    result = {
        "mode": mode,
        "tools": selected_tools,  # ✅ luôn là list
        "scores": boosted,
        "reasoning": reasoning
    }

    print(f"📋 [RESULT] {result}")
    print("================= 🧭 DETECT END =================\n")
    return result
