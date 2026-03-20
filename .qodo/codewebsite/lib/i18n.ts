export const LANGUAGES = {
  en: "English",
  vi: "Tiếng Việt",
  zh: "中文",
  ja: "日本語",
  ko: "한국어",
} as const

export type Language = keyof typeof LANGUAGES

export const DEFAULT_LANGUAGE: Language = "en"

// Translation strings for the application
export const translations = {
  en: {
    common: {
      home: "Home",
      destinations: "Destinations",
      guides: "Guides",
      about: "About",
      contact: "Contact",
      search: "Search",
      language: "Language",
      loading: "Loading...",
      noResults: "No results found",
      festivals: "Festivals",
      activities: "Activities",
      hotels: "Hotels",
      restaurants: "Restaurants",
    },
    header: {
      title: "Vietnam Travel",
      subtitle: "Discover Vietnamese Destinations",
    },
    home: {
      heroTitle: "Discover Vietnam's Hidden Gems",
      heroSubtitle:
        "Explore breathtaking landscapes, rich cultural heritage, and unforgettable experiences across Vietnam with AI-powered personalized recommendations.",
      exploreButton: "Explore Destinations",
      chatButton: "Ask AI Assistant",
      featureTitle1: "Comprehensive Guides",
      featureDesc1:
        "Detailed travel information for every destination, from best times to visit to local dining recommendations.",
      featureTitle2: "AI Assistant",
      featureDesc2:
        "Get personalized travel recommendations and answers to any questions with our intelligent chatbot.",
      featureTitle3: "Multi-Language Support",
      featureDesc3: "Access content in multiple languages to help travelers from around the world explore Vietnam.",
    },
    destinations: {
      title: "Explore Vietnamese Destinations",
      subtitle:
        "Discover {count} amazing destinations across Vietnam. Filter by region and type to find your perfect adventure.",
      region: "Region",
      type: "Type",
      resetFilters: "Reset Filters",
      showing: "Showing {current} of {total} destinations",
      bestTime: "Best time:",
      allRegions: "All Regions",
      allTypes: "All Types",
      noDestinations: "No destinations found matching your criteria.",
    },
    regions: {
      north: "North",
      central: "Central",
      south: "South",
    },
    categories: {
      beach: "Beach",
      mountain: "Mountain",
      cultural: "Cultural",
      historic: "Historic",
      urban: "Urban",
    },
    detail: {
      highlights: "Must-See Highlights",
      practicalInfo: "Practical Information",
      tips: "Travel Tips",
      readyToExplore: "Ready to explore {name}?",
      useChatbot: "Use our AI chatbot to get personalized recommendations and tips.",
      chatWithAI: "Chat with AI Assistant",
      viewOther: "View Other Destinations",
      notFound: "Destination Not Found",
      backToDestinations: "Back to Destinations",
    },
    footer: {
      description:
        "Discover the beauty, culture, and wonder of Vietnam through personalized travel guides and AI-powered recommendations.",
      explore: "Explore",
      resources: "Resources",
      contact: "Contact",
      allDestinations: "All Destinations",
      travelGuides: "Travel Guides",
      aboutUs: "About Us",
      faq: "FAQ",
      blog: "Blog",
      contactUs: "Contact Us",
      copyright: "© {year} Vietnam Travel. All rights reserved. This is a non-commercial educational project.",
    },
  },
  vi: {
    common: {
      home: "Trang chủ",
      destinations: "Điểm đến",
      guides: "Hướng dẫn",
      about: "Về chúng tôi",
      contact: "Liên hệ",
      search: "Tìm kiếm",
      language: "Ngôn ngữ",
      loading: "Đang tải...",
      noResults: "Không tìm thấy kết quả",
      festivals: "Lễ hội",
      activities: "Hoạt động",
      hotels: "Khách sạn",
      restaurants: "Nhà hàng",
    },
    header: {
      title: "Du Lịch Việt Nam",
      subtitle: "Khám phá các điểm đến Việt Nam",
    },
    home: {
      heroTitle: "Khám phá những viên ngọc ẩn khuất của Việt Nam",
      heroSubtitle:
        "Khám phá những cảnh quan tuyệt đẹp, di sản văn hóa phong phú, và những trải nghiệm không quên trên khắp Việt Nam với các khuyến nghị được cá nhân hóa bởi AI.",
      exploreButton: "Khám phá điểm đến",
      chatButton: "Hỏi trợ lý AI",
      featureTitle1: "Hướng dẫn toàn diện",
      featureDesc1:
        "Thông tin du lịch chi tiết cho mỗi điểm đến, từ thời gian tốt nhất để thăm đến các khuyến nghị ăn uống địa phương.",
      featureTitle2: "Trợ lý AI",
      featureDesc2:
        "Nhận các khuyến nghị du lịch được cá nhân hóa và câu trả lời cho bất kỳ câu hỏi nào với chatbot thông minh của chúng tôi.",
      featureTitle3: "Hỗ trợ nhiều ngôn ngữ",
      featureDesc3:
        "Truy cập nội dung bằng nhiều ngôn ngữ để giúp du khách từ khắp nơi trên thế giới khám phá Việt Nam.",
    },
    destinations: {
      title: "Khám phá các điểm đến Việt Nam",
      subtitle:
        "Khám phá {count} điểm đến tuyệt vời trên khắp Việt Nam. Lọc theo khu vực và loại để tìm cuộc phiêu lưu hoàn hảo của bạn.",
      region: "Khu vực",
      type: "Loại",
      resetFilters: "Đặt lại bộ lọc",
      showing: "Hiển thị {current} trong {total} điểm đến",
      bestTime: "Thời gian tốt nhất:",
      allRegions: "Tất cả khu vực",
      allTypes: "Tất cả loại",
      noDestinations: "Không tìm thấy điểm đến phù hợp với tiêu chí của bạn.",
    },
    regions: {
      north: "Miền Bắc",
      central: "Miền Trung",
      south: "Miền Nam",
    },
    categories: {
      beach: "Bãi biển",
      mountain: "Núi",
      cultural: "Văn hóa",
      historic: "Lịch sử",
      urban: "Thành phố",
    },
    detail: {
      highlights: "Những điểm nhấn phải xem",
      practicalInfo: "Thông tin thực tế",
      tips: "Mẹo du lịch",
      readyToExplore: "Sẵn sàng khám phá {name}?",
      useChatbot: "Sử dụng chatbot AI của chúng tôi để nhận các khuyến nghị và mẹo được cá nhân hóa.",
      chatWithAI: "Chat với trợ lý AI",
      viewOther: "Xem các điểm đến khác",
      notFound: "Điểm đến không tìm thấy",
      backToDestinations: "Quay lại điểm đến",
    },
    footer: {
      description:
        "Khám phá vẻ đẹp, văn hóa, và kỳ diệu của Việt Nam thông qua các hướng dẫn du lịch được cá nhân hóa và các khuyến nghị được cung cấp bởi AI.",
      explore: "Khám phá",
      resources: "Tài nguyên",
      contact: "Liên hệ",
      allDestinations: "Tất cả điểm đến",
      travelGuides: "Hướng dẫn du lịch",
      aboutUs: "Về chúng tôi",
      faq: "Câu hỏi thường gặp",
      blog: "Blog",
      contactUs: "Liên hệ với chúng tôi",
      copyright: "© {year} Du Lịch Việt Nam. Bảo lưu mọi quyền. Đây là một dự án giáo dục phi lợi nhuận.",
    },
  },
  zh: {
    common: {
      home: "主页",
      destinations: "目的地",
      guides: "指南",
      about: "关于",
      contact: "联系",
      search: "搜索",
      language: "语言",
      loading: "加载中...",
      noResults: "未找到结果",
      festivals: "节日",
      activities: "活动",
      hotels: "酒店",
      restaurants: "餐厅",
    },
    header: {
      title: "越南旅游",
      subtitle: "探索越南目的地",
    },
    home: {
      heroTitle: "发现越南的隐藏宝石",
      heroSubtitle: "通过人工智能提供的个性化推荐，探索越南各地令人惊叹的景观、丰富的文化遗产和难忘的体验。",
      exploreButton: "探索目的地",
      chatButton: "询问AI助手",
      featureTitle1: "综合指南",
      featureDesc1: "每个目的地的详细旅游信息，从最佳访问时间到当地餐饮推荐。",
      featureTitle2: "AI助手",
      featureDesc2: "通过我们的智能聊天机器人获得个性化的旅游建议和任何问题的答案。",
      featureTitle3: "多语言支持",
      featureDesc3: "以多种语言访问内容，帮助世界各地的旅行者探索越南。",
    },
    destinations: {
      title: "探索越南目的地",
      subtitle: "探索越南各地{count}个惊人的目的地。按地区和类型筛选以找到您完美的冒险。",
      region: "地区",
      type: "类型",
      resetFilters: "重置筛选器",
      showing: "显示{current}个，共{total}个目的地",
      bestTime: "最佳时间:",
      allRegions: "所有地区",
      allTypes: "所有类型",
      noDestinations: "未找到符合您条件的目的地。",
    },
    regions: {
      north: "北部",
      central: "中部",
      south: "南部",
    },
    categories: {
      beach: "海滩",
      mountain: "山地",
      cultural: "文化",
      historic: "历史",
      urban: "城市",
    },
    detail: {
      highlights: "必看亮点",
      practicalInfo: "实用信息",
      tips: "旅游提示",
      readyToExplore: "准备好探索{name}吗？",
      useChatbot: "使用我们的AI聊天机器人获取个性化建议和提示。",
      chatWithAI: "与AI助手聊天",
      viewOther: "查看其他目的地",
      notFound: "未找到目的地",
      backToDestinations: "返回目的地",
    },
    footer: {
      description: "通过个性化旅游指南和人工智能驱动的建议，发现越南的美丽、文化和奇迹。",
      explore: "探索",
      resources: "资源",
      contact: "联系",
      allDestinations: "所有目的地",
      travelGuides: "旅游指南",
      aboutUs: "关于我们",
      faq: "常见问题",
      blog: "博客",
      contactUs: "联系我们",
      copyright: "© {year} 越南旅游。版权所有。这是一个非营利教育项目。",
    },
  },
  ja: {
    common: {
      home: "ホーム",
      destinations: "目的地",
      guides: "ガイド",
      about: "について",
      contact: "お問い合わせ",
      search: "検索",
      language: "言語",
      loading: "読み込み中...",
      noResults: "結果が見つかりません",
      festivals: "フェスティバル",
      activities: "アクティビティ",
      hotels: "ホテル",
      restaurants: "レストラン",
    },
    header: {
      title: "ベトナム旅行",
      subtitle: "ベトナムの目的地を発見",
    },
    home: {
      heroTitle: "ベトナムの隠れた宝石を発見",
      heroSubtitle:
        "AI搭載のパーソナライズされた推奨事項を使用して、ベトナム全土の素晴らしい風景、豊かな文化遺産、忘れられない経験を探索してください。",
      exploreButton: "目的地を探索",
      chatButton: "AIアシスタントに質問",
      featureTitle1: "包括的なガイド",
      featureDesc1: "各目的地の詳細な旅行情報。訪問に最適な時期から地元の食事の推奨まで。",
      featureTitle2: "AIアシスタント",
      featureDesc2:
        "当社のインテリジェントチャットボットでパーソナライズされた旅行推奨事項と質問への回答を取得してください。",
      featureTitle3: "多言語サポート",
      featureDesc3: "複数の言語でコンテンツにアクセスして、世界中の旅行者がベトナムを探索するのに役立ちます。",
    },
    destinations: {
      title: "ベトナムの目的地を探索",
      subtitle:
        "ベトナム全土の{count}個の驚くべき目的地を発見してください。地域とタイプでフィルタリングして、完璧な冒険を見つけてください。",
      region: "地域",
      type: "タイプ",
      resetFilters: "フィルターをリセット",
      showing: "{total}個の目的地のうち{current}個を表示",
      bestTime: "最適な時期:",
      allRegions: "すべての地域",
      allTypes: "すべてのタイプ",
      noDestinations: "ご指定の条件に合う目的地が見つかりません。",
    },
    regions: {
      north: "北部",
      central: "中部",
      south: "南部",
    },
    categories: {
      beach: "ビーチ",
      mountain: "山",
      cultural: "文化",
      historic: "歴史",
      urban: "都市",
    },
    detail: {
      highlights: "必見のハイライト",
      practicalInfo: "実用的な情報",
      tips: "旅行のヒント",
      readyToExplore: "{name}を探索する準備はできていますか？",
      useChatbot: "AIチャットボットを使用してパーソナライズされた推奨事項とヒントを取得してください。",
      chatWithAI: "AIアシスタントとチャット",
      viewOther: "他の目的地を表示",
      notFound: "目的地が見つかりません",
      backToDestinations: "目的地に戻る",
    },
    footer: {
      description:
        "パーソナライズされた旅行ガイドとAI搭載の推奨事項を通じて、ベトナムの美しさ、文化、不思議を発見してください。",
      explore: "探索",
      resources: "リソース",
      contact: "お問い合わせ",
      allDestinations: "すべての目的地",
      travelGuides: "旅行ガイド",
      aboutUs: "について",
      faq: "よくある質問",
      blog: "ブログ",
      contactUs: "お問い合わせ",
      copyright: "© {year} ベトナム旅行。著作権所有。これは非営利教育プロジェクトです。",
    },
  },
  ko: {
    common: {
      home: "홈",
      destinations: "목적지",
      guides: "가이드",
      about: "정보",
      contact: "연락처",
      search: "검색",
      language: "언어",
      loading: "로딩 중...",
      noResults: "결과를 찾을 수 없습니다",
      festivals: "축제",
      activities: "활동",
      hotels: "호텔",
      restaurants: "레스토랑",
    },
    header: {
      title: "베트남 여행",
      subtitle: "베트남 목적지 발견",
    },
    home: {
      heroTitle: "베트남의 숨겨진 보석 발견",
      heroSubtitle:
        "AI 기반 개인 맞춤형 추천과 함께 베트남 전역의 숨막히는 풍경, 풍부한 문화 유산 및 잊을 수 없는 경험을 탐험하세요.",
      exploreButton: "목적지 탐험",
      chatButton: "AI 어시스턴트에 질문",
      featureTitle1: "포괄적인 가이드",
      featureDesc1: "방문하기 가장 좋은 시간부터 현지 식사 추천까지 모든 목적지에 대한 자세한 여행 정보입니다.",
      featureTitle2: "AI 어시스턴트",
      featureDesc2: "당사의 지능형 챗봇을 통해 개인 맞춤형 여행 추천 및 모든 질문에 대한 답변을 얻으세요.",
      featureTitle3: "다국어 지원",
      featureDesc3: "여러 언어로 콘텐츠에 액세스하여 전 세계의 여행자가 베트남을 탐험할 수 있도록 지원합니다.",
    },
    destinations: {
      title: "베트남 목적지 탐험",
      subtitle:
        "베트남 전역의 {count}개의 놀라운 목적지를 발견하세요. 지역 및 유형별로 필터링하여 완벽한 모험을 찾으세요.",
      region: "지역",
      type: "유형",
      resetFilters: "필터 재설정",
      showing: "{total}개 중 {current}개 목적지 표시",
      bestTime: "최적 시간:",
      allRegions: "모든 지역",
      allTypes: "모든 유형",
      noDestinations: "귀하의 기준에 맞는 목적지를 찾을 수 없습니다.",
    },
    regions: {
      north: "북부",
      central: "중부",
      south: "남부",
    },
    categories: {
      beach: "해변",
      mountain: "산",
      cultural: "문화",
      historic: "역사",
      urban: "도시",
    },
    detail: {
      highlights: "반드시 볼 하이라이트",
      practicalInfo: "실용적인 정보",
      tips: "여행 팁",
      readyToExplore: "{name}을(를) 탐험할 준비가 되셨습니까?",
      useChatbot: "당사의 AI 챗봇을 사용하여 개인 맞춤형 추천 및 팁을 얻으세요.",
      chatWithAI: "AI 어시스턴트와 대화",
      viewOther: "다른 목적지 보기",
      notFound: "목적지를 찾을 수 없습니다",
      backToDestinations: "목적지로 돌아가기",
    },
    footer: {
      description: "개인 맞춤형 여행 가이드 및 AI 기반 추천을 통해 베트남의 아름다움, 문화 및 불가사의를 발견하세요.",
      explore: "탐험",
      resources: "리소스",
      contact: "연락처",
      allDestinations: "모든 목적지",
      travelGuides: "여행 가이드",
      aboutUs: "정보",
      faq: "자주 묻는 질문",
      blog: "블로그",
      contactUs: "문의하기",
      copyright: "© {year} 베트남 여행. 판권 소유. 이것은 비영리 교육 프로젝트입니다.",
    },
  },
} as const

export function getTranslation(lang: Language, key: string, defaultValue?: string): string {
  const keys = key.split(".")
  let value: any = translations[lang]

  for (const k of keys) {
    value = value?.[k]
  }

  return value || defaultValue || key
}

export function translateWithParams(lang: Language, key: string, params: Record<string, string | number>): string {
  let text = getTranslation(lang, key, key)

  Object.entries(params).forEach(([key, value]) => {
    text = text.replace(`{${key}}`, String(value))
  })

  return text
}
