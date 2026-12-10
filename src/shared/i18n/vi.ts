import type { MessageCatalog } from './types.ts';

export const viCatalog: MessageCatalog = {
  locale: 'vi',
  app: {
    name: 'TLU Geodesy Lab',
    vietnameseName: 'Phòng thực hành Trắc địa',
    fullTitle: 'TLU Geodesy Lab — Phòng thực hành Trắc địa',
    subtitle: 'Geodesy Learning Toolkit',
    versionBadge: 'v0.0.2 — Geographic Coordinates',
    versionNumber: '0.0.2',
    sloganEn: 'Learning Geodesy through Software Engineering.',
    sloganVi: 'Học Trắc địa thông qua kỹ nghệ phần mềm.',
    phaseTag: 'Phase 01 — Tọa độ địa lý & Định vị PC',
    architectureTag: 'PC-first / Web-first / Android-ready',
  },
  nav: {
    skipToContent: 'Chuyển đến nội dung chính',
    openMenu: 'Mở danh mục điều hướng',
    closeMenu: 'Đóng danh mục điều hướng',
    primaryNavigationLabel: 'Điều hướng chính TLU Geodesy Lab',
    homeLabel: 'Tổng quan',
    backToHome: 'Quay lại Tổng quan',
    modulesHeading: 'Các phân hệ thực hành',
    unknownRouteBanner:
      'Đường dẫn không tồn tại trong Phase 00; hệ thống đã hiển thị trang Tổng quan.',
  },
  status: {
    underDevelopment: 'Chức năng đang được phát triển.',
    foundationActive: 'Đang hoạt động (Phase 00)',
    phase01ImplementedAwaitingOwnerCheck: 'Phase 01 — Đã triển khai (chờ đo thực tế PC)',
    plannedBadgePrefix: 'Kế hoạch',
    noFakeDataNotice:
      'Các phân hệ chưa triển khai không hiển thị số liệu đo giả lập và không thực thi thuật toán trắc địa chưa được kiểm chứng.',
  },
  home: {
    heroTitle: 'Không gian học tập và thực hành Trắc địa trên trình duyệt PC',
    heroSubtitle:
      'Dự án giáo dục độc lập được phát triển theo hướng Web-first bằng TypeScript thuần cho lõi tính toán, sẵn sàng đóng gói Android ở giai đoạn sau mà không viết lại lõi trắc địa.',
    overviewHeading: 'Trạng thái nền tảng Phase 00',
    modulesSectionTitle: 'Tám phân hệ chức năng',
    modulesSectionHint:
      'Chọn từng phân hệ để xem phạm vi học thuật, nguyên tắc khoa học và lộ trình triển khai.',
    principlesTitle: 'Nguyên tắc kỹ nghệ và khoa học cốt lõi',
    principlesItems: [
      'Tách biệt rõ chuyển đổi datum, chuyển đổi hệ quy chiếu (CRS) và phép chiếu bản đồ.',
      'Phân biệt tọa độ trắc địa (φ, λ) với tọa độ phẳng (Easting/Northing) và quy ước trục X/Y tại Việt Nam.',
      'Phân biệt độ cao ellipsoid, độ cao chính xác/thủy chuẩn và mốc cao độ địa phương; không coi độ cao GNSS thiết bị tiêu dùng là độ cao quốc gia.',
      'Lõi TypeScript trong domain/ và core/ hoàn toàn độc lập với React, DOM và API trình duyệt.',
    ],
    openModuleLabel: 'Mở phân hệ',
  },
  placeholder: {
    educationalPurposeHeading: 'Mục tiêu học thuật',
    plannedCapabilitiesHeading: 'Phạm vi chức năng dự kiến',
    scientificNotesHeading: 'Lưu ý khoa học và kiểm soát chất lượng',
    foundationContractHeading: 'Hợp đồng kiến trúc đã khởi tạo ở Phase 00',
    disabledActionLabel: 'Chưa kích hoạt trong Phase 00',
  },
  settings: {
    title: 'Cài đặt & Giới thiệu',
    subtitle:
      'Quản lý giao diện hiển thị, cấu trúc bản địa hóa và thông tin pháp lý của dự án giáo dục.',
    appearanceHeading: 'Giao diện hiển thị',
    appearanceDescription:
      'Chuyển đổi giữa chế độ sáng, chế độ tối hoặc đồng bộ theo thiết lập của hệ điều hành.',
    themeLabels: {
      light: 'Sáng',
      dark: 'Tối',
      system: 'Theo hệ thống',
    },
    themeDescriptions: {
      light: 'Nền trắng sáng, chữ xanh đậm có độ tương phản cao cho môi trường học tập ban ngày.',
      dark: 'Nền xanh đêm dịu mắt, đảm bảo độ tương phản dễ đọc trong điều kiện ánh sáng yếu.',
      system: 'Tự động đồng bộ theo tùy chọn giao diện Sáng/Tối của Windows hoặc trình duyệt.',
    },
    activeThemePrefix: 'Đang áp dụng:',
    resolvedLight: 'Chế độ sáng',
    resolvedDark: 'Chế độ tối',
    storageNote:
      'Chỉ lưu tùy chọn giao diện không nhạy cảm trong trình duyệt (localStorage). Không lưu vị trí hay dữ liệu cá nhân.',
    localizationHeading: 'Ngôn ngữ & Bản địa hóa',
    currentLanguageLabel: 'Ngôn ngữ mặc định',
    currentLanguageValue: 'Tiếng Việt (vi)',
    englishStatusLabel:
      'Giao diện tiếng Anh (en) đã được thiết kế sẵn kiến trúc tập trung — Chức năng đang được phát triển.',
    futurePreferencesHeading: 'Cấu hình trắc địa mặc định (Giai đoạn tiếp theo)',
    futurePreferencesItems: [
      'Hệ quy chiếu tọa độ (CRS) mặc định (WGS84 / VN-2000 / UTM).',
      'Bộ tham số phép chiếu múi 3° và múi 6° đã xác minh nguồn.',
      'Đơn vị đo góc (độ thập phân / DMS) và đơn vị khoảng cách.',
    ],
    aboutHeading: 'Giới thiệu dự án',
    authorLabel: 'Tác giả phát triển',
    authorValue: 'Developed by Khanh-Trang Tran (Trần Khánh Trang).',
    inspirationLabel: 'Nguồn cảm hứng học thuật',
    inspirationValue:
      'Inspired by the Geodesy course taught by PGS.TS. Bùi Thị Kiên Trinh, Đại học Thủy lợi.',
    disclaimerLabel: 'Tuyên bố độc lập',
    disclaimerValue:
      'Dự án học tập cá nhân, không phải sản phẩm chính thức của Trường Đại học Thủy lợi.',
    sloganLabel: 'Khẩu hiệu',
    platformLabel: 'Lộ trình nền tảng',
    platformValue:
      'Khởi đầu trên trình duyệt PC (Windows 11); sẵn sàng đóng gói Android qua Capacitor ở Phase 06 (App ID dự kiến: vn.khanhtrang.tlugeodesylab).',
    licenseLabel: 'Giấy phép mã nguồn gốc',
    licenseValue: 'MIT License (bảo toàn thông báo bản quyền của các thư viện bên thứ ba).',
  },
  routeTitles: {
    home: 'Tổng quan',
    positioning: 'Định vị (GPS/GNSS)',
    coordinate: 'Chuyển đổi tọa độ',
    projection: 'Tham số phép chiếu',
    helmert: 'Chuyển đổi 7 tham số',
    map: 'Bản đồ',
    calculator: 'Tính toán trắc địa',
    points: 'Quản lý điểm đo',
    settings: 'Cài đặt',
  },
  features: {
    positioning: {
      title: 'Định vị (GPS/GNSS)',
      shortDescription:
        'Lấy vị trí hiện tại từ trình duyệt PC, xem sai số/độ cao ellipsoid khi có và nhập tọa độ thủ công quy đổi sang độ–phút–giây (DMS).',
      educationalPurpose:
        'Giúp người học thực hành thu nhận tọa độ địa lý WGS84 trên trình duyệt, đọc hiểu sai số ngang và phân biệt nguồn định vị trình duyệt với trị đo vệ tinh chuyên dụng.',
      plannedPhase: 'Phase 01 — Đã triển khai (chờ xác minh thực tế trên PC)',
      plannedCapabilities: [
        'Lấy vĩ độ, kinh độ qua Web Geolocation API chỉ khi người dùng nhấn nút chủ động.',
        'Hiển thị độ thập phân (tối đa 7 chữ số), DMS (3 chữ số giây), sai số ngang (m), độ cao ellipsoid WGS84 (khi có) và dấu thời gian địa phương.',
        'Biểu diễn độ cao/sai số độ cao thiếu là "Không có dữ liệu", tuyệt đối không mặc định bằng 0.',
        'Xử lý tường minh lỗi từ chối quyền, không có vị trí, hết thời gian chờ, trình duyệt không hỗ trợ hoặc ngữ cảnh không bảo mật.',
        'Chế độ Nhập tọa độ thủ công hoạt động độc lập, không cần quyền vị trí hay mạng sau khi tải trang.',
      ],
      scientificNotes: [
        'Web Geolocation API không xác nhận nguồn đo là GPS/GNSS, Wi-Fi hay IP; kết quả luôn ghi rõ là định vị thiết bị/trình duyệt.',
        'Độ cao thiết bị cung cấp (nếu có) không phải độ cao thủy chuẩn, cao độ VN-2000 hay mốc cao độ đã kiểm định.',
        'Không lưu trữ hay gửi tọa độ thực tế ra máy chủ ngoài; không yêu cầu quyền vị trí khi mới mở trang.',
      ],
      phase00ContractSummary:
        'Đã kết nối BrowserPositioningProvider với hợp đồng PositioningProvider, bộ điều phối chống gọi trùng/bỏ qua callback trễ và lõi chuyển đổi DD ↔ DMS thuần TypeScript.',
    },
    coordinate: {
      title: 'Chuyển đổi tọa độ',
      shortDescription:
        'Chuyển đổi thuận/nghịch giữa WGS84, VN-2000, UTM (mở rộng HN72), độ thập phân và độ-phút-giây (DMS).',
      educationalPurpose:
        'Thực hành chuyển đổi tọa độ giữa hệ tọa độ địa lý và hệ tọa độ phẳng vuông góc với quản lý tường minh về mã CRS, thứ tự trục và đơn vị đo.',
      plannedPhase: 'Phase 02 — Động cơ chuyển đổi tọa độ',
      plannedCapabilities: [
        'Hỗ trợ hệ quy chiếu WGS84, VN-2000, UTM và định hướng mở rộng HN72.',
        'Chuyển đổi giữa tọa độ địa lý (φ, λ) và tọa độ phẳng (Easting/Northing).',
        'Định dạng và quy đổi độ thập phân (DD) sang độ-phút-giây (DMS) và ngược lại.',
        'Chuyển đổi thuận và nghịch cho điểm đơn lẻ, sau đó mở rộng xử lý theo lô.',
      ],
      scientificNotes: [
        'Luôn phân biệt rõ quy ước trục X/Y của trắc địa Việt Nam (X Bắc, Y Đông) với quy ước GIS/toán học (X Đông, Y Bắc).',
        'Không tích hợp Proj4js trong Phase 00; mọi thuật toán ở Phase 02 phải có kiểm chứng chéo với PROJ/QGIS và bài tập chuẩn.',
      ],
      phase00ContractSummary:
        'Đã định nghĩa GeographicCoordinate, ProjectedCoordinate, DmsCoordinate, CrsDefinition, giao diện CoordinateTransformer và hàm kiểm định biên tọa độ.',
    },
    projection: {
      title: 'Tham số phép chiếu',
      shortDescription:
        'Quản lý mô hình ellipsoid, datum, kinh tuyến trục, múi chiếu 3°/6°, hệ số biến dạng và tọa độ giả.',
      educationalPurpose:
        'Làm rõ mối quan hệ giữa ellipsoid quy chiếu, phép chiếu hình trụ ngang đồng góc (UTM / Transverse Mercator / Gauss-Krüger) và cấu hình múi chiếu theo khu vực.',
      plannedPhase: 'Phase 02 — Động cơ chuyển đổi tọa độ',
      plannedCapabilities: [
        'Cấu trúc mô hình Ellipsoid, Datum, CRS và phương pháp chiếu.',
        'Quản lý kinh tuyến trục, vĩ độ gốc, múi 3° và múi 6°, hệ số tỷ lệ k0, False Easting và False Northing.',
        'Theo dõi thứ tự trục, đơn vị chiều dài và nguồn gốc xác minh tham số.',
      ],
      scientificNotes: [
        'Không mặc định mọi cấu hình VN-2000 múi 3° hoặc 6° dùng chung một bộ tham số.',
        'Các cấu hình theo tỉnh/thành chỉ được đưa vào sau khi đối chiếu văn bản/nguồn thẩm quyền và ghi rõ phạm vi áp dụng.',
      ],
      phase00ContractSummary:
        'Đã định nghĩa EllipsoidDefinition, DatumDefinition, ProjectionParameters và bộ kiểm định tính hợp lệ cho bán trục lớn, độ dẹt nghịch đảo và hệ số tỷ lệ.',
    },
    helmert: {
      title: 'Chuyển đổi 7 tham số',
      shortDescription:
        'Hợp đồng chuyển đổi datum 3D (Tx, Ty, Tz, Rx, Ry, Rz, s) với quy ước dấu quay và nguồn gốc tham số.',
      educationalPurpose:
        'Hỗ trợ người học phân biệt rõ chuyển đổi datum 3 chiều (Bursa-Wolf / Helmert 7 tham số) với phép chiếu bản đồ 2 chiều, đặc biệt là ảnh hưởng của quy ước dấu góc quay.',
      plannedPhase: 'Phase 02 — Động cơ chuyển đổi tọa độ',
      plannedCapabilities: [
        'Biểu diễn 3 tham số tịnh tiến (Tx, Ty, Tz), 3 góc quay (Rx, Ry, Rz) và 1 hệ số tỷ lệ (s).',
        'Xác định rõ datum nguồn, datum đích và chiều biến đổi thuận/nghịch.',
        'Phân biệt tường minh quy ước Position Vector (EPSG:9606) và Coordinate Frame (EPSG:9607).',
        'Lưu đơn vị từng tham số, nguồn thẩm quyền, phạm vi áp dụng và epoch quy chiếu.',
      ],
      scientificNotes: [
        'Không mã hóa cứng bộ 7 tham số quốc gia chưa được kiểm chứng trong Phase 00.',
        'Bộ kiểm định từ chối chạy biến đổi nếu tham số chưa được đánh dấu xác minh nguồn.',
      ],
      phase00ContractSummary:
        'Đã định nghĩa Helmert7Parameters, RotationConvention, ParameterProvenance, giao diện HelmertTransformer và kiểm định yêu cầu xác minh nguồn.',
    },
    map: {
      title: 'Bản đồ',
      shortDescription:
        'Không gian hiển thị vị trí hiện tại, điểm đo, tuyến đo, đa giác và nhập/xuất dữ liệu GIS.',
      educationalPurpose:
        'Trực quan hóa các điểm khống chế, đường chuyền, khu vực đo đạc và đối chiếu trực tiếp kết quả tính toán trắc địa trên nền bản đồ.',
      plannedPhase: 'Phase 04 — Web GIS & Bản đồ',
      plannedCapabilities: [
        'Hiển thị điểm vị trí hiện tại (khi được phép), danh sách điểm đo, đường gấp khúc và đa giác.',
        'Hỗ trợ lớp nền trực tuyến và nghiên cứu khả năng bản đồ ngoại tuyến theo giấy phép phù hợp.',
        'Nhập/xuất dữ liệu chuẩn GeoJSON và KML.',
      ],
      scientificNotes: [
        'Phase 00 không tải thư viện bản đồ (OpenLayers), không tải tile trực tuyến và không hiển thị điểm đánh dấu giả lập.',
      ],
      phase00ContractSummary:
        'Đã chuẩn bị tuyến điều hướng độc lập và khung hiển thị chờ tích hợp tầng platform/web ở Phase 04.',
    },
    calculator: {
      title: 'Tính toán trắc địa',
      shortDescription:
        'Tính khoảng cách, góc phương vị, chu vi/diện tích đa giác, chênh cao và tra cứu mảnh bản đồ 1:1.000.000.',
      educationalPurpose:
        'Cung cấp các công cụ tính toán cơ bản bám sát bài tập học phần Trắc địa, giúp đối chiếu công thức lý thuyết với kết quả số.',
      plannedPhase: 'Phase 03 — Máy tính trắc địa',
      plannedCapabilities: [
        'Tính khoảng cách giữa hai điểm (phân biệt khoảng cách trắc địa trên ellipsoid và khoảng cách phẳng).',
        'Tính góc phương vị thực/trắc địa và góc định hướng lưới chiếu.',
        'Tính chu vi và diện tích đa giác từ danh sách đỉnh tọa độ.',
        'Chuyển đổi định dạng tọa độ và tính chênh cao giữa hai mốc.',
        'Xác định danh pháp mảnh bản đồ, trọng tâm là hệ thống mảnh bản đồ tỷ lệ 1:1.000.000.',
      ],
      scientificNotes: [
        'Mọi kết quả tính toán phải ghi rõ hệ quy chiếu, phương pháp tính và đơn vị đo.',
        'Độ chính xác chữ số hiển thị (IEEE-754 binary64) luôn khác với độ chính xác thực tế của phép đo ngoài thực địa.',
      ],
      phase00ContractSummary:
        'Đã định nghĩa giao diện SurveyingCalculator phân tách DistanceComputationMethod, AzimuthKind, MapSheetStandard và stub từ chối tính giả.',
    },
    points: {
      title: 'Quản lý điểm đo',
      shortDescription:
        'Lưu trữ, phân loại và quản lý danh mục điểm đo kèm CRS ngang, kiểu độ cao, sai số và ghi chú thực địa.',
      educationalPurpose:
        'Rèn luyện thói quen chuẩn hóa siêu dữ liệu điểm đo trắc địa (mã điểm, hệ tọa độ, hệ độ cao, dấu thời gian) trước khi lưu trữ hoặc xuất sang GIS.',
      plannedPhase: 'Phase 04 — Web GIS & Lưu trữ cục bộ',
      plannedCapabilities: [
        'Quản lý mã điểm, tên điểm, tọa độ địa lý hoặc tọa độ phẳng kèm mã CRS ngang bắt buộc.',
        'Ghi nhận cao độ, kiểu độ cao (ellipsoid / chính xác / mốc địa phương) và datum đứng khi xác định.',
        'Lưu độ chính xác định vị, thời điểm đo và mô tả thực địa cục bộ trên trình duyệt (IndexedDB).',
        'Xuất và nhập tệp CSV, KML, GeoJSON ở các giai đoạn sau.',
      ],
      scientificNotes: [
        'Không cho phép lưu điểm đo có mã CRS không khớp với tọa độ bên trong hoặc thiếu định danh hệ quy chiếu.',
        'Chưa triển khai lưu trữ bền vững dữ liệu điểm đo trong Phase 00.',
      ],
      phase00ContractSummary:
        'Đã định nghĩa mô hình SurveyPoint và hàm validateSurveyPoint kiểm tra đồng nhất mã CRS, tính hữu hạn của số liệu và dấu thời gian ISO-8601.',
    },
    settings: {
      title: 'Cài đặt',
      shortDescription:
        'Tùy chỉnh giao diện sáng/tối/hệ thống, kiến trúc ngôn ngữ và thông tin dự án giáo dục.',
      educationalPurpose:
        'Đảm bảo khả năng tiếp cận giao diện, minh bạch thông tin tác giả, nguồn cảm hứng học thuật và tuyên bố độc lập của dự án.',
      plannedPhase: 'Phase 00 (Giao diện & Giới thiệu) / Mở rộng các giai đoạn sau',
      plannedCapabilities: [
        'Chuyển đổi chủ đề Sáng, Tối và Theo hệ thống (đã hoạt động trong Phase 00).',
        'Hiển thị phiên bản, tác giả, lời cảm ơn học phần và tuyên bố dự án độc lập.',
        'Tùy chọn CRS mặc định, đơn vị đo và chuyển đổi sang tiếng Anh ở các giai đoạn sau.',
      ],
      scientificNotes: [
        'Chỉ lưu tùy chọn giao diện không nhạy cảm tại localStorage; không sử dụng công cụ theo dõi hay phân tích người dùng.',
      ],
      phase00ContractSummary:
        'Đã triển khai hệ thống chủ đề Sáng/Tối/Hệ thống, kho từ điển tiếng Việt tập trung (src/shared/i18n/) và màn hình giới thiệu dự án.',
    },
  },
};
