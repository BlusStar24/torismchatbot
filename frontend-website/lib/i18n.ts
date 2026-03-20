export const LANGUAGES = {
  en: "English",
  vi: "Tiếng Việt",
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
      back: "Back",
      explore: "Explore",
      contribute: "Contribute",
    },
    header: {
      title: "TravelMate VietNam",
      subtitle: "Discover Vietnamese Destinations",
    },
    home: {
      heroTitle: "Discover Vietnam's Hidden Gems",
      heroSubtitle:
        "Explore breathtaking landscapes, rich cultural heritage, and unforgettable experiences across Vietnam with AI-powered personalized recommendations.",
      exploreButton: "Explore Destinations",
      chatButton: "Ask AI Assistant",
      featureSectionTitle: "Why Choose TravelMate VietNam?",
      featureTitle1: "Comprehensive Guides",
      featureDesc1:
        "Detailed travel information for every destination, from best times to visit to local dining recommendations.",
      featureTitle2: "AI Assistant",
      featureDesc2:
        "Get personalized travel recommendations and answers to any questions with our intelligent chatbot.",
      featureTitle3: "Multi-Language Support",
      featureDesc3: "Access content in multiple languages to help travelers from around the world explore Vietnam.",
    },
    explore: {
      heroTitle: "Explore Vietnam",
      heroSubtitle:
        "Start your journey by selecting a province, then discover destinations, festivals, activities, hotels, and restaurants.",
      selectTitle: "Select Your Province",
      selectDescription: "Choose a province to explore destinations, festivals, activities, hotels, and restaurants",
      regionLabels: {
        north: "North Vietnam",
        central: "Central Vietnam",
        south: "South Vietnam",
      },
    },
    exploreCategory: {
      heroTitle: "{category} in {province}",
      heroSubtitle: "Discover {category} available in {province}",
      showing: "Showing {current} of {total} {category} in {province}",
      noData: {
        destinations: "No destinations available for this province yet.",
        festivals: "No festivals are available for this province yet.",
        activities: "No activities are available for this province yet.",
        hotels: "No hotels are available for this province yet.",
        restaurants: "No restaurants are available for this province yet.",
      },
      emptyDescription: "You can come back later or explore the complete list of destinations.",
      viewAllDestinations: "View all destinations",
      fetchError: "Unable to load data for this province. Please try again later.",
    },
    keywordFilter: {
      summary: "Showing {current} of {total} destinations in {province}",
      filterLabel: "Filter by featured keywords",
      clear: "Clear filter",
      all: "All",
      mapHeading: "{province} map",
      emptyTitle: "No matching destinations found.",
      emptyDescription: "Try a different keyword or clear the current filter.",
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
      searchPlaceholder: "Search destinations...",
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
    contribute: {
      heroTitle: "Share your favorite places with the community",
      heroSubtitle:
        "Help us keep TravelMate up to date by suggesting destinations, festivals, activities, hotels, or restaurants travelers should experience.",
      heroBadge: "Community-powered data",
      formTitle: "Contribution form",
      formDescription: "Provide as much information as possible so our editorial team can verify your suggestion quickly.",
      typeLabel: "What would you like to contribute?",
      nameLabel: "Place name",
      cityLabel: "City / Province",
      addressLabel: "Address",
      descriptionLabel: "Short description",
      imagesLabel: "Image URLs",
      imagesHint: "Paste up to 10 links, separated by commas or new lines.",
      contactNameLabel: "Your name (optional)",
      contactEmailLabel: "Email for follow up (optional)",
      requiredHint: "Fields marked with * are required.",
      submit: "Submit contribution",
      submitting: "Sending proposal...",
      successTitle: "Thank you for sharing!",
      successDescription: "Our team will review your suggestion and add it to the platform soon.",
      errorTitle: "Could not send contribution",
      errorDescription: "Please double-check the details and try again.",
      sidebarTitle: "Why contributions matter",
      sidebarDescription: "Local insights from explorers like you keep TravelMate accurate and inspiring for everyone.",
      sidebarStat1Title: "5 content types",
      sidebarStat1Description: "Destinations, festivals, activities, hotels, and restaurants",
      sidebarStat2Title: "Under 5 minutes",
      sidebarStat2Description: "Average time to send a complete proposal",
      guidelinesTitle: "Helpful tips before submitting",
      guidelinesItem1: "Use the official or most common name of the place.",
      guidelinesItem2: "Include the exact city and address so we can map it precisely.",
      guidelinesItem3: "Share direct image links if available (Drive, Cloudinary, etc.).",
      guidelinesItem4: "Tell us why the place is special or what travelers can expect.",
    },
    footer: {
      description:
        "Discover the beauty, culture, and wonder of Vietnam through personalized travel guides and AI-powered recommendations.",
      explore: "Explore",
      resources: "Resources",
      contact: "Contact",
      allDestinations: "All Destinations",
      travelGuides: "Travel Guides",
      exploreProvinces: "Explore Provinces",
      aboutUs: "About Us",
      faq: "FAQ",
      blog: "Blog",
      contactUs: "Contact Us",
      copyright: "© {year} TravelMate VietNam. All rights reserved. This is a non-commercial educational project.",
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
      back: "Quay lại",
      explore: "Khám phá",
      contribute: "Đóng góp",
    },
    header: {
      title: "TravelMate VietNam",
      subtitle: "Khám phá các điểm đến Việt Nam",
    },
    home: {
      heroTitle: "Khám phá những viên ngọc ẩn khuất của Việt Nam",
      heroSubtitle:
        "Khám phá những cảnh quan tuyệt đẹp, di sản văn hóa phong phú, và những trải nghiệm không quên trên khắp Việt Nam với các khuyến nghị được cá nhân hóa bởi AI.",
      exploreButton: "Khám phá điểm đến",
      chatButton: "Hỏi trợ lý AI",
      featureSectionTitle: "Vì sao chọn TravelMate VietNam?",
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
    explore: {
      heroTitle: "Khám phá Việt Nam",
      heroSubtitle:
        "Bắt đầu hành trình bằng cách chọn một tỉnh, sau đó khám phá điểm đến, lễ hội, hoạt động, khách sạn và nhà hàng.",
      selectTitle: "Chọn tỉnh thành",
      selectDescription: "Chọn tỉnh để khám phá điểm đến, lễ hội, hoạt động, khách sạn và nhà hàng",
      regionLabels: {
        north: "Bắc Bộ",
        central: "Trung Bộ",
        south: "Nam Bộ",
      },
    },
    exploreCategory: {
      heroTitle: "{category} tại {province}",
      heroSubtitle: "Khám phá {category} tại {province}",
      showing: "Hiển thị {current} trong {total} {category} tại {province}",
      noData: {
        destinations: "Chưa có dữ liệu điểm đến cho tỉnh này.",
        festivals: "Chưa có dữ liệu lễ hội cho tỉnh này.",
        activities: "Chưa có dữ liệu hoạt động cho tỉnh này.",
        hotels: "Chưa có dữ liệu khách sạn cho tỉnh này.",
        restaurants: "Chưa có dữ liệu nhà hàng cho tỉnh này.",
      },
      emptyDescription: "Bạn có thể quay lại sau hoặc xem danh sách điểm đến chung.",
      viewAllDestinations: "Xem tất cả điểm đến",
      fetchError: "Không thể tải dữ liệu cho tỉnh này. Vui lòng thử lại sau.",
    },
    keywordFilter: {
      summary: "Hiển thị {current} trong {total} điểm đến tại {province}",
      filterLabel: "Lọc theo từ khóa nổi bật",
      clear: "Xóa bộ lọc",
      all: "Tất cả",
      mapHeading: "Bản đồ {province}",
      emptyTitle: "Không tìm thấy địa điểm phù hợp.",
      emptyDescription: "Thử chọn từ khóa khác hoặc xóa bộ lọc hiện tại.",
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
      searchPlaceholder: "Tìm kiếm điểm đến...",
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
    contribute: {
      heroTitle: "Chia sẻ địa điểm yêu thích của bạn với cộng đồng",
      heroSubtitle:
        "Giúp TravelMate luôn cập nhật bằng cách đề xuất điểm đến, lễ hội, hoạt động, khách sạn hoặc nhà hàng mà bạn thấy ấn tượng.",
      heroBadge: "Dữ liệu từ cộng đồng",
      formTitle: "Biểu mẫu đóng góp",
      formDescription: "Hãy cung cấp càng nhiều thông tin càng tốt để đội ngũ biên tập có thể xác minh nhanh chóng.",
      typeLabel: "Bạn muốn đề xuất gì?",
      nameLabel: "Tên địa điểm",
      cityLabel: "Tỉnh / Thành phố",
      addressLabel: "Địa chỉ",
      descriptionLabel: "Mô tả ngắn",
      imagesLabel: "Liên kết hình ảnh",
      imagesHint: "Dán tối đa 10 đường dẫn, cách nhau bằng dấu phẩy hoặc xuống dòng.",
      contactNameLabel: "Tên của bạn (không bắt buộc)",
      contactEmailLabel: "Email để liên hệ (không bắt buộc)",
      requiredHint: "Các trường có * là bắt buộc.",
      submit: "Gửi đề xuất",
      submitting: "Đang gửi...",
      successTitle: "Cảm ơn bạn đã chia sẻ!",
      successDescription: "Chúng tôi sẽ rà soát và sớm bổ sung địa điểm vào nền tảng.",
      errorTitle: "Không thể gửi đề xuất",
      errorDescription: "Vui lòng kiểm tra thông tin và thử lại.",
      sidebarTitle: "Vì sao đóng góp quan trọng",
      sidebarDescription: "Những gợi ý từ cộng đồng giúp TravelMate chính xác và giàu cảm hứng hơn.",
      sidebarStat1Title: "5 loại nội dung",
      sidebarStat1Description: "Điểm đến, lễ hội, hoạt động, khách sạn, nhà hàng",
      sidebarStat2Title: "Chưa đến 5 phút",
      sidebarStat2Description: "Trung bình thời gian hoàn thành một đề xuất đầy đủ",
      guidelinesTitle: "Một vài lưu ý trước khi gửi",
      guidelinesItem1: "Sử dụng tên chính thức hoặc tên phổ biến của địa điểm.",
      guidelinesItem2: "Nhập chính xác tỉnh/thành và địa chỉ để chúng tôi định vị dễ dàng.",
      guidelinesItem3: "Đính kèm liên kết hình ảnh nếu có (Drive, Cloudinary, v.v.).",
      guidelinesItem4: "Chia sẻ lý do vì sao địa điểm đặc biệt hoặc trải nghiệm của bạn.",
    },
    footer: {
      description:
        "Khám phá vẻ đẹp, văn hóa, và kỳ diệu của Việt Nam thông qua các hướng dẫn du lịch được cá nhân hóa và các khuyến nghị được cung cấp bởi AI.",
      explore: "Khám phá",
      resources: "Tài nguyên",
      contact: "Liên hệ",
      allDestinations: "Tất cả điểm đến",
      travelGuides: "Hướng dẫn du lịch",
      exploreProvinces: "Khám phá tỉnh/thành",
      aboutUs: "Về chúng tôi",
      faq: "Câu hỏi thường gặp",
      blog: "Blog",
      contactUs: "Liên hệ với chúng tôi",
      copyright: "© {year} TravelMate VietNam. Bảo lưu mọi quyền. Đây là một dự án giáo dục phi lợi nhuận.",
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
