import {
  APP_VERSION,
  APP_VERSION_BADGE,
} from '../../app/version.ts';
import type { MessageCatalog } from './types.ts';

export const viCatalog: MessageCatalog = {
  locale: 'vi',
  app: {
    name: 'TLU Geodesy Lab',
    vietnameseName: 'Phòng thực hành Trắc địa',
    fullTitle: 'TLU Geodesy Lab — Phòng thực hành Trắc địa',
    subtitle: 'Geodesy Learning Toolkit',
    versionBadge: APP_VERSION_BADGE,
    versionNumber: APP_VERSION,
    sloganEn: 'Learning Geodesy through Software Engineering.',
    sloganVi: 'Học Trắc địa thông qua kỹ nghệ phần mềm.',
    phaseTag: 'Phase 04 — Web GIS & Quản lý điểm đo',
    architectureTag: 'PC-first / Web-first / Mobile-ready',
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
      'Đường dẫn không tồn tại trong ứng dụng; hệ thống đã hiển thị trang Tổng quan.',
  },
  status: {
    underDevelopment: 'Chức năng đang được phát triển.',
    foundationActive: 'Cài đặt giao diện & Giới thiệu',
    phase01ImplementedAwaitingOwnerCheck: 'Phase 01 — Chờ đo thực tế PC',
    phase02ValidatedActive: 'Phase 02 — Đối chứng PROJ 9.5.1',
    phase02HelmertLimited: 'Phase 02 — Học thuật (1 mốc ECEF)',
    phase03ValidatedActive: 'Phase 03 — Đối chứng PROJ 9.5.1',
    phase04Active: 'Phase 04 — Web GIS cục bộ (Chờ nghiệm thu PC)',
    plannedBadgePrefix: 'Kế hoạch',
    noFakeDataNotice:
      'Các phân hệ chưa triển khai không hiển thị số liệu đo giả lập và không thực thi thuật toán trắc địa chưa được kiểm chứng.',
  },
  home: {
    heroTitle: 'Không gian học tập và thực hành Trắc địa trên trình duyệt PC',
    heroSubtitle:
      'Dự án giáo dục độc lập được phát triển theo hướng Web-first bằng TypeScript thuần cho lõi tính toán, sẵn sàng đóng gói Android ở giai đoạn sau mà không viết lại lõi trắc địa.',
    overviewHeading: 'Tổng quan hiện trạng ứng dụng',
    modulesSectionTitle: 'Tám phân hệ chức năng',
    modulesSectionHint:
      'Nhãn trạng thái phản ánh mức kiểm chứng thực tế từng phân hệ (tách biệt kiểm chứng số học với nghiệm thu thiết bị/thủ công trên PC).',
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
    openAboutPageLabel: 'Mở trang Giới thiệu & Lời tri ân →',
  },
  about: {
    title: 'Giới thiệu & Lời tri ân học thuật',
    subtitle:
      'Thông tin dự án phần mềm giáo dục độc lập, nguồn cảm hứng học thuật và tuyên bố minh bạch.',
    footerLinkLabel: 'Giới thiệu',
    backToSettings: 'Quay lại Cài đặt',
    dedicationHeading: 'Lời tri ân học thuật',
    dedicationText:
      'Chân thành cảm ơn cô Bùi Thị Kiên Trinh và Bộ môn Trắc địa – Bản đồ, với lòng biết ơn và sự trân trọng những kiến thức được truyền dạy.',
    inspirationHeading: 'Nguồn cảm hứng học thuật',
    lecturerLabel: 'Giảng viên',
    lecturerValue: 'PGS.TS. Bùi Thị Kiên Trinh',
    courseLabel: 'Học phần',
    courseValue: 'Trắc địa (Geodesy)',
    departmentLabel: 'Bộ môn',
    departmentValue: 'Bộ môn Trắc địa – Bản đồ',
    universityLabel: 'Trường',
    universityValue: 'Trường Đại học Thủy lợi (Thuyloi University)',
    projectInfoHeading: 'Thông tin dự án',
    applicationLabel: 'Ứng dụng',
    vietnameseNameLabel: 'Tên tiếng Việt',
    versionLabel: 'Phiên bản hiện tại',
    authorLabel: 'Tác giả',
    authorValue: 'Trần Khánh Trang (Khanh-Trang Tran)',
    initiationDateLabel: 'Ngày khởi tạo dự án',
    initiationDateValue: '10/12/2026',
    mottoLabel: 'Khẩu hiệu',
    mottoValue: 'Learning Geodesy through Software Engineering',
    architectureLabel: 'Kiến trúc',
    architectureValue: 'PC-first / Web-first / Mobile-ready',
    licenseLabel: 'Giấy phép dự kiến',
    licenseValue: 'MIT',
    purposeLabel: 'Mục đích',
    purposeValue:
      'Phần mềm giáo dục độc lập, phi thương mại (Independent, non-commercial educational software)',
    disclaimerHeading: 'Tuyên bố độc lập & minh bạch',
    disclaimerBody:
      'Đây là dự án học tập cá nhân độc lập, phi thương mại — không phải sản phẩm chính thức của Trường Đại học Thủy lợi, không ngụ ý sự bảo trợ hay xác nhận chính thức của nhà trường, và không ngụ ý giảng viên tham gia phát triển mã nguồn phần mềm.',
    logoNotice:
      'Ứng dụng sử dụng biểu trưng hình học trắc địa nguyên bản và không sử dụng logo chính thức của Trường Đại học Thủy lợi khi chưa được phép.',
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
    about: 'Giới thiệu',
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
        'Chuyển đổi thuận/nghịch giữa 8 hệ quy chiếu WGS 84, VN-2000 (TM-3, UTM) và UTM WGS 84 qua phép biến đổi học thuật EPSG:6960.',
      educationalPurpose:
        'Thực hành chuyển đổi tọa độ giữa hệ địa lý và hệ tọa độ phẳng vuông góc với quản lý tường minh mã EPSG, quy ước trục X/Y Việt Nam, phạm vi áp dụng và vết tính toán.',
      plannedPhase: 'Phase 02 — Đã triển khai & đối chứng PROJ 9.5.1',
      plannedCapabilities: [
        'Hỗ trợ 8 preset EPSG: 4326, 4756, 5897, 9209, 3405, 3406, 32648 và 32649.',
        'Chuyển đổi thuận/nghịch không làm tròn trung gian, tách biệt đổi datum (EPSG:6960) và phép chiếu cùng datum.',
        'Hiển thị rõ X (Northing/Bắc), Y (Easting/Đông) cùng độ thập phân, DMS và vết tính toán.',
        'So sánh học thuật trực tiếp EPSG:5897 (múi 3°) và EPSG:3405 (múi 6°).',
      ],
      scientificNotes: [
        'Luôn phân biệt quy ước X/Y trắc địa Việt Nam (X Bắc, Y Đông) với thứ tự EPSG (Easting, Northing).',
        'Giả định h = 0 m nội bộ khi chuyển đổi 2D; không dùng độ cao GNSS Phase 01 làm độ cao thủy chuẩn.',
      ],
      phase00ContractSummary:
        'Đã triển khai danh mục CRS bất biến, bộ chuyển đổi trục, adapter Proj4js cô lập và dịch vụ chuyển đổi đạt sai số ≤ 0.02 m (thực tế ~10⁻⁹ m) so với PROJ 9.5.1.',
    },
    projection: {
      title: 'Tham số phép chiếu',
      shortDescription:
        'Tra cứu chỉ đọc 8 preset EPSG (WGS 84, VN-2000 TM-3 múi 3° và UTM múi 6°), so sánh k₀, kinh tuyến trục và vùng áp dụng.',
      educationalPurpose:
        'Làm rõ mối quan hệ giữa ellipsoid quy chiếu, datum, phép chiếu Transverse Mercator múi 3°/6°, hệ số biến dạng k₀ và giới hạn vùng áp dụng.',
      plannedPhase: 'Phase 02 — Đã triển khai (Tra cứu chỉ đọc)',
      plannedCapabilities: [
        'Tra cứu đầy đủ ellipsoid, datum, kinh tuyến trục, vĩ độ gốc, k₀, FE/FN, đơn vị, trục và vùng áp dụng.',
        'So sánh trực tiếp múi 3° (TM-3, k₀=0.9999) và múi 6° (UTM, k₀=0.9996).',
        'Tùy chỉnh kinh tuyến trục tự do (CUSTOM) tạm khóa cho đến khi có đối chứng PROJ độc lập.',
      ],
      scientificNotes: [
        'Không khẳng định preset trùng kinh tuyến trục là cấu hình địa chính chính thức của một tỉnh.',
        'Phân biệt vùng áp dụng chính thức (area of use) với dải múi danh định (nominal zone).',
      ],
      phase00ContractSummary:
        'Đã gắn trực tiếp vào danh mục bất biến CRS_REGISTRY (src/core/geodesy/crsRegistry.ts).',
    },
    helmert: {
      title: 'Chuyển đổi 7 tham số',
      shortDescription:
        'Đối chiếu tham số gốc EPSG:6960 (Coordinate Frame) với dạng chuẩn hóa Proj4js (Position Vector) và máy tính hạt nhân địa tâm ECEF.',
      educationalPurpose:
        'Phân biệt rõ quy ước dấu góc quay (Coordinate Frame vs Position Vector), đổi quy ước vs đảo chiều phép biến đổi, và lõi đại số 3D ECEF của phép chuyển đổi datum.',
      plannedPhase: 'Phase 02 — Đã triển khai (Học thuật)',
      plannedCapabilities: [
        'Đối chiếu song song tham số gốc EPSG:6960 (EPSG:9607) và chuỗi +towgs84 chuẩn hóa cho Proj4js.',
        'Hiển thị đơn vị giây cung ↔ radian và ppm ↔ hệ số (1 + s·10⁻⁶).',
        'Máy tính hạt nhân Helmert góc nhỏ 3D trong hệ địa tâm ECEF (X, Y, Z mét) với nghịch đảo ma trận 3×3 chính xác.',
      ],
      scientificNotes: [
        'Tách bạch nguồn học thuật EPSG:6960 với nguồn văn bản Quyết định 05/2007/QĐ-BTNMT.',
        'Hệ địa tâm ECEF (X, Y, Z) hoàn toàn khác tọa độ phẳng chiếu bản đồ (X, Y).',
      ],
      phase00ContractSummary:
        'Đã triển khai operationRegistry.ts và helmertKernel.ts thuần TypeScript.',
    },
    map: {
      title: 'Bản đồ',
      shortDescription:
        'Bản đồ Web GIS OpenLayers cục bộ: không nền mặc định, lưới mảnh VN-2000 1:1.000.000, chấm/vẽ đo trên WGS 84 hoặc lưới chiếu Phase 02 và bật OSM trực tuyến tùy chọn.',
      educationalPurpose:
        'Trực quan hóa điểm đo, tuyến đo, đa giác và khung mảnh bản đồ 1:1.000.000 VN-2000, phân biệt rõ phép chiếu hiển thị EPSG:3857 với phép tính trắc địa.',
      plannedPhase: 'Phase 04 — Đã triển khai (Web GIS cục bộ)',
      plannedCapabilities: [
        'Chế độ mặc định Không nền (0 kết nối ngoài), lưới kinh vĩ tuyến WGS 84 và tùy chọn bật nền OpenStreetMap sau khi xác nhận quyền riêng tư.',
        'Lớp mảnh bản đồ VN-2000 1:1.000.000 (đai B–F, cột 47–50) làm dày cạnh 0.25° và chuyển sang WGS 84 qua EPSG:6960.',
        'Vẽ điểm, đường, đa giác và đo trực tiếp bằng lõi trắc địa Phase 03; nhận điểm từ Phase 01–03 và nhập nhanh GeoJSON/KML.',
      ],
      scientificNotes: [
        'EPSG:3857 chỉ dùng làm phép chiếu hiển thị bản đồ; tuyệt đối không dùng để đo khoảng cách hay diện tích trắc địa.',
        'Không tự động truy vấn GPS hay tải tile mạng ngoài khi mở trang.',
      ],
      phase00ContractSummary:
        'Tách biệt tầng lõi toán học src/core/gis/ với tầng hiển thị OpenLayers cô lập tại src/platform/map/.',
    },
    calculator: {
      title: 'Tính toán trắc địa',
      shortDescription:
        'Tra cứu danh pháp mảnh 1:1.000.000 (QCVN 75), tính khoảng cách–phương vị, chu vi–diện tích đa giác, chênh cao và bài toán thuận (phẳng & ellipsoid WGS 84).',
      educationalPurpose:
        'Thực hành 5 bài toán cốt lõi của học phần Trắc địa với tách biệt nghiêm ngặt giữa hình học phẳng lưới chiếu và trắc địa trên ellipsoid WGS 84.',
      plannedPhase: 'Phase 03 — Đã triển khai & đối chứng PROJ 9.5.1',
      plannedCapabilities: [
        'Xác định danh pháp mảnh bản đồ 1:1.000.000 vùng Phụ lục F QCVN 75:2023/BTNMT (đai B–F, cột 47–50), kèm sơ đồ lưới SVG và tra cứu ngược.',
        'Tính khoảng cách và góc phương vị (phẳng lưới chiếu & ellipsoid WGS 84 qua GeographicLib).',
        'Tính chu vi và diện tích đa giác đơn (Shoelace phẳng có kiểm tra tự cắt & đa giác trắc địa cục bộ WGS 84).',
        'Tính chênh cao ΔH = H_B − H_A yêu cầu xác nhận cùng hệ quy chiếu độ cao.',
        'Tính tọa độ điểm mới (bài toán thuận phẳng và ellipsoid WGS 84).',
      ],
      scientificNotes: [
        'Phân biệt khoảng cách lưới chiếu, khoảng cách trắc địa trên ellipsoid và khoảng cách địa hình thực tế.',
        'Không tính khoảng cách Euclid hay diện tích Shoelace m² trực tiếp trên độ góc kinh/vĩ độ.',
      ],
      phase00ContractSummary:
        'Đã triển khai 5 mô-đun thuần TypeScript (mapSheets, planarSurvey, geodesicAdapter, polygonSurvey, elevationDifference) với GeographicLib cô lập.',
    },
    points: {
      title: 'Quản lý điểm đo',
      shortDescription:
        'Lưu trữ cục bộ (IndexedDB), tìm kiếm, lọc, chỉnh sửa điểm đo cùng đường/đa giác, đồng bộ với Bản đồ và nhập/xuất CSV, GeoJSON, KML an toàn.',
      educationalPurpose:
        'Rèn luyện quản trị dữ liệu trắc địa có kiểm soát nguồn gốc (CRS gốc, phép biến đổi datum, loại độ cao, dấu thời gian) và trao đổi dữ liệu GIS an toàn.',
      plannedPhase: 'Phase 04 — Đã triển khai (IndexedDB & Trao đổi tệp)',
      plannedCapabilities: [
        'Quản lý điểm đo kèm tọa độ gốc + CRS gốc riêng biệt với vị trí WGS 84 bản đồ, phân loại, thẻ và ghi chú.',
        'Lưu riêng đường (LineString) và đa giác (Polygon) trong cơ sở dữ liệu IndexedDB có fallback bộ nhớ và giao dịch nguyên tử.',
        'Nhập/xuất cục bộ CSV RFC 4180 (chống formula injection), GeoJSON RFC 7946 và tập con KML an toàn.',
      ],
      scientificNotes: [
        'Chỉnh sửa tọa độ thủ công sẽ hủy thông số sai số/nguồn đo cũ để tránh lưu giữ thông tin không còn hợp lệ.',
        'Dữ liệu IndexedDB gắn theo trình duyệt và cổng truy cập; không phải bản sao lưu lâu dài.',
      ],
      phase00ContractSummary:
        'Đã chuẩn hóa SurveyPointRecord, SurveyGeometryRecord (schema v1), cổng SurveyStoragePort và bộ trao đổi cục bộ src/data/exchange/.',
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
