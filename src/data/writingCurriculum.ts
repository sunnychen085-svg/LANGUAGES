import type { WritingPromptItem } from '../types/learning';
import { YUE_DE_FR_WRITING } from './yueDeFrCurriculum';

export const WRITING_PROMPTS: WritingPromptItem[] = [
  ...YUE_DE_FR_WRITING,
  // ================= ENGLISH (British Council LearnEnglish / OER Commons / IELTS) =================
  {
    id: 'en_wr_a1_introduce_routine',
    language: 'en',
    level: 'A1',
    title: 'My Cozy Study Routine',
    taskTypeVi: 'Đoạn văn ngắn · Đời sống',
    prompt:
      'Write a short paragraph (50–90 words) describing your daily routine and when you usually practice English.',
    promptVi:
      'Viết một đoạn văn ngắn (50–90 từ) mô tả lịch trình hằng ngày của bạn và khung giờ bạn thường luyện tiếng Anh.',
    minCount: 50,
    maxCount: 90,
    outlineVi: [
      'Giới thiệu giờ thức dậy và hoạt động buổi sáng.',
      'Nêu khung giờ cố định bạn học từ vựng hoặc nghe tiếng Anh.',
      'Chia sẻ cảm giác của bạn sau mỗi buổi học ngắn.',
    ],
    targetExpressions: ['every morning', 'usually', 'for twenty minutes', 'after dinner', 'feel proud'],
    modelAnswer:
      'Every morning I wake up at 6:30 AM and make a warm cup of tea. Before work, I usually study English for twenty minutes at my desk. First, I review ten flashcards to remember new words. In the evening, I listen to a short podcast while relaxing with my cat. This simple routine helps me stay happy and consistent every day.',
    modelTranslationVi:
      'Mỗi sáng tôi thức dậy lúc 6:30 và pha một tách trà ấm. Trước khi đi làm, tôi thường học tiếng Anh hai mươi phút tại bàn học. Đầu tiên, tôi ôn mười tấm flashcard để nhớ từ mới. Buổi tối, tôi nghe một tập podcast ngắn trong lúc thư giãn cùng chú mèo. Thói quen đơn giản này giúp tôi luôn vui vẻ và đều đặn mỗi ngày.',
    sourceLibrary: 'British Council LearnEnglish · A1 Writing',
  },
  {
    id: 'en_wr_a2_friendly_email',
    language: 'en',
    level: 'A2',
    title: 'Email Inviting a Friend to a Study Club',
    taskTypeVi: 'Email thân mật · Giao tiếp',
    prompt:
      'Write an informal email (75–120 words) inviting a friend to join your weekend English conversation club at a local café.',
    promptVi:
      'Viết một email thân mật (75–120 từ) mời một người bạn tham gia câu lạc bộ giao tiếp tiếng Anh cuối tuần tại quán cà phê gần nhà.',
    minCount: 75,
    maxCount: 120,
    outlineVi: [
      'Lời chào thân thiện và hỏi thăm tình hình gần đây.',
      'Nêu thời gian, địa điểm và hoạt động chính của buổi gặp mặt.',
      'Nhấn mạnh bầu không khí thoải mái và mời bạn trả lời xác nhận.',
    ],
    targetExpressions: ['How have you been?', 'break the ice', 'this Saturday morning', 'no pressure', 'Let me know'],
    modelAnswer:
      'Hi Linh,\n\nHow have you been? I am starting a small English conversation club with three friends this Saturday morning at 9:30 AM at Bloom Cat Café. We plan to grab coffee, break the ice with a fun warm-up game, and practice everyday topics for an hour. There is no pressure at all — everyone is still learning and helping each other improve. Would you like to join us? Let me know by Friday evening so I can save you a seat!\n\nBest,\nMinh',
    modelTranslationVi:
      'Chào Linh,\n\nDạo này bạn thế nào rồi? Mình sắp mở một câu lạc bộ giao tiếp tiếng Anh nhỏ cùng ba người bạn vào 9:30 sáng thứ Bảy này tại quán Bloom Cat Café. Tụi mình dự định uống cà phê, chơi trò khởi động vui để phá tan sự ngại ngùng rồi luyện nói chủ đề đời sống trong một giờ. Không áp lực chút nào đâu — mọi người đều đang học và hỗ trợ nhau tiến bộ. Bạn có muốn tham gia cùng tụi mình không? Nhắn mình trước tối thứ Sáu để mình giữ chỗ nhé!\n\nThân mến,\nMinh',
    sourceLibrary: 'British Council LearnEnglish · A2 Writing',
  },
  {
    id: 'en_wr_b1_opinion_microlearning',
    language: 'en',
    level: 'B1',
    title: 'Short Daily Practice vs. Weekend Cramming',
    taskTypeVi: 'Đoạn văn nêu quan điểm · B1',
    prompt:
      'Some learners prefer studying a language for 15 minutes every day, while others study for 3 hours once a week. Which method do you think is more effective? Write 110–160 words.',
    promptVi:
      'Một số người thích học ngoại ngữ 15 phút mỗi ngày, số khác lại học 3 tiếng một lần mỗi tuần. Bạn thấy cách nào hiệu quả hơn? Viết 110–160 từ.',
    minCount: 110,
    maxCount: 160,
    outlineVi: [
      'Mở bài: Nêu rõ quan điểm ủng hộ học ngắn mỗi ngày.',
      'Thân bài 1: Giải thích lợi ích cho trí nhớ dài hạn (spaced repetition).',
      'Thân bài 2: So sánh với sự mệt mỏi khi học nhồi nhét cuối tuần.',
      'Kết bài: Tóm gọn thông điệp thực tế cho người đi làm/sinh viên.',
    ],
    targetExpressions: ['stay consistent', 'pay close attention to', 'on the other hand', 'as a result', 'in the long run'],
    modelAnswer:
      'In my opinion, studying a foreign language for fifteen minutes every day is far more effective than cramming for three hours on the weekend. First, daily exposure keeps new vocabulary fresh in your memory. When you review flashcards regularly, your brain builds stronger connections and you pay closer attention to natural phrases. On the other hand, marathon study sessions often cause mental fatigue, so learners forget most of the material by the following Monday. Furthermore, a short routine is much easier to fit into a busy work or school schedule. As a result, learners rarely skip sessions and can maintain a steady streak. In the long run, consistency always beats intensity.',
    modelTranslationVi:
      'Theo quan điểm của tôi, học ngoại ngữ mười lăm phút mỗi ngày hiệu quả hơn nhiều so với việc nhồi nhét ba giờ vào cuối tuần. Thứ nhất, tiếp xúc hằng ngày giữ cho từ vựng mới luôn tươi mới trong trí nhớ. Khi bạn ôn flashcard đều đặn, não bộ tạo liên kết bền vững hơn và bạn chú ý kỹ hơn tới các cụm từ tự nhiên. Ngược lại, các buổi học kéo dài thường gây mệt mỏi tinh thần nên người học quên phần lớn kiến thức vào thứ Hai tuần sau. Hơn nữa, lịch trình ngắn rất dễ lồng ghép vào thời gian biểu bận rộn. Nhờ đó, người học ít bỏ buổi và giữ được chuỗi đều đặn. Về lâu dài, sự kiên trì luôn chiến thắng cường độ nhất thời.',
    sourceLibrary: 'OER Commons · Intermediate Composition',
  },
  {
    id: 'en_wr_b2_ielts_hybrid_work',
    language: 'en',
    level: 'B2',
    title: 'Essay: Remote Work and Urban Communities',
    taskTypeVi: 'Bài luận IELTS / B2',
    prompt:
      'Many companies now allow employees to work remotely several days a week. Do the advantages of this trend outweigh the disadvantages? Write 160–240 words.',
    promptVi:
      'Nhiều doanh nghiệp hiện cho phép nhân viên làm việc từ xa vài ngày mỗi tuần. Lợi ích của xu hướng này có vượt trội hơn bất lợi không? Viết 160–240 từ.',
    minCount: 160,
    maxCount: 240,
    outlineVi: [
      'Mở bài: Diễn giải lại đề bài và khẳng định lợi ích vượt trội nếu tổ chức hợp lý.',
      'Đoạn 1 (Lợi ích): Tiết kiệm thời gian đi lại, nâng cao tập trung và sức khỏe tinh thần.',
      'Đoạn 2 (Bất lợi & Giải pháp): Giảm tương tác tự phát -> mô hình hybrid giải quyết được.',
      'Kết bài: Tóm tắt nhận định cân bằng.',
    ],
    targetExpressions: ['strike a delicate balance', 'meet deadlines', 'widely believed to', 'however', 'viable alternative'],
    modelAnswer:
      'Flexible remote work has rapidly transformed modern workplaces, and I believe its benefits clearly outweigh the drawbacks when implemented thoughtfully. The primary advantage is the substantial reduction in daily commuting stress. Without spending hours in heavy traffic, employees regain valuable time for rest, personal development, and family life, which is widely believed to boost long-term productivity. Moreover, quiet home workspaces allow staff to focus deeply on complex analytical tasks and meet tight deadlines more reliably.\n\nAdmittedly, full-time remote arrangements can weaken spontaneous collaboration and make new hires feel isolated. However, adopting a hybrid schedule offers a viable alternative that addresses these concerns directly. By reserving two office days for brainstorming and mentorship while keeping three days remote, organizations strike a delicate balance between teamwork and autonomy. Consequently, flexible work policies represent a durable step forward for both employees and urban communities.',
    modelTranslationVi:
      'Làm việc từ xa linh hoạt đã nhanh chóng thay đổi môi trường công sở hiện đại, và tôi tin lợi ích của nó vượt trội rõ rệt so với bất lợi khi được triển khai hợp lý. Lợi ích lớn nhất là giảm đáng kể căng thẳng đi lại hằng ngày. Không còn mất hàng giờ kẹt xe, nhân viên có thêm thời gian quý giá để nghỉ ngơi, phát triển bản thân và chăm lo gia đình, điều được tin rộng rãi là nâng cao năng suất dài hạn. Hơn nữa, không gian làm việc yên tĩnh tại nhà giúp tập trung sâu vào công việc phức tạp và hoàn thành hạn chót ổn định hơn.\n\nTuy vậy, làm việc từ xa toàn thời gian có thể làm giảm sự hợp tác tự phát và khiến nhân viên mới thấy cô lập. Tuy nhiên, lịch trình kết hợp (hybrid) là phương án thay thế khả thi giải quyết trực tiếp vấn đề này. Khi dành hai ngày lên văn phòng để thảo luận ý tưởng và ba ngày làm từ xa, tổ chức đạt được điểm cân bằng tinh tế giữa tinh thần đồng đội và quyền tự chủ.',
    sourceLibrary: 'OER Commons · Academic Writing & IELTS Prep',
  },
  {
    id: 'en_wr_c1_formal_proposal',
    language: 'en',
    level: 'C1',
    title: 'Proposal: Open-Access Library Corner at Work',
    taskTypeVi: 'Văn bản đề xuất trang trọng · C1',
    prompt:
      'Write a concise formal proposal (180–260 words) recommending that your university or company create a multilingual open-access reading & audio corner.',
    promptVi:
      'Viết một bản đề xuất trang trọng ngắn gọn (180–260 từ) kiến nghị trường đại học hoặc công ty xây dựng góc đọc & nghe đa ngôn ngữ nguồn mở.',
    minCount: 180,
    maxCount: 260,
    outlineVi: [
      'Mục tiêu đề xuất: Nêu rõ vấn đề và tầm nhìn.',
      'Lợi ích đo lường được: Năng lực ngoại ngữ, giao tiếp quốc tế, chi phí thấp nhờ OER.',
      'Kế hoạch triển khai khả thi và lời kêu gọi phê duyệt.',
    ],
    targetExpressions: ['Not only does', 'mitigate', 'stand in stark contrast to', 'pragmatic', 'a foregone conclusion'],
    modelAnswer:
      'Purpose: This proposal outlines a pragmatic plan to establish a quiet multilingual reading and audio corner utilizing free Open Educational Resources (OER).\n\nRationale: In an increasingly globalized workplace, cross-cultural communication is essential, yet commercial language subscriptions often carry prohibitive costs. Curating open-access materials from respected public repositories stands in stark contrast to expensive one-size-fits-all courses. Not only does a shared learning corner mitigate financial barriers, but it also fosters peer accountability across departments.\n\nImplementation: We recommend dedicating an existing lounge alcove equipped with printed CEFR-graded readers, QR links to open-license podcasts, and weekly 30-minute language exchange tables. Initial setup requires minimal funding since OER textbooks and corpora are freely licensed.\n\nConclusion: Given the strong interest already expressed by staff, sustained participation is virtually a foregone conclusion. Approving this modest pilot will measurably elevate our team’s global readiness within one quarter.',
    modelTranslationVi:
      'Mục đích: Đề xuất này trình bày kế hoạch thực tế nhằm xây dựng góc đọc và nghe đa ngôn ngữ yên tĩnh sử dụng Tài nguyên Giáo dục Mở (OER) miễn phí.\n\nCơ sở: Trong môi trường làm việc toàn cầu hóa, giao tiếp đa văn hóa là thiết yếu, nhưng các gói học thương mại thường rất tốn kém. Việc tuyển chọn tài liệu mở từ các kho uy tín tương phản rõ rệt với những khóa học đắt đỏ rập khuôn. Một góc học tập chung không chỉ giảm thiểu rào cản chi phí mà còn tạo động lực đồng hành giữa các phòng ban.\n\nTriển khai: Chúng tôi kiến nghị tận dụng một góc thư giãn sẵn có với sách đọc phân cấp CEFR, mã QR podcast giấy phép mở và bàn trao đổi ngôn ngữ 30 phút hằng tuần.\n\nKết luận: Với sự quan tâm mạnh mẽ từ nhân viên, sự tham gia bền vững gần như là điều chắc chắn.',
    sourceLibrary: 'Cambridge / OER Commons · C1 Advanced Writing',
  },

  // ================= CHINESE (HSK 2–6 Open Syllabus · 写作) =================
  {
    id: 'zh_wr_a2_weekend_plan',
    language: 'zh',
    level: 'A2',
    title: '我的周末计划 (Kế hoạch cuối tuần)',
    taskTypeVi: 'Đoạn văn ngắn · HSK 2–3',
    prompt: '请用60到110个汉字写一段话，介绍一下你这个周末打算做什么，以及你什么时候复习中文。',
    promptVi: 'Viết 60–110 chữ Hán giới thiệu dự định cuối tuần này của bạn và thời gian bạn ôn tiếng Trung.',
    minCount: 60,
    maxCount: 110,
    outlineVi: [
      'Nêu hoạt động sáng thứ Bảy (nghỉ ngơi, uống cà phê hoặc gặp bạn).',
      'Nêu kế hoạch ôn chữ Hán / flashcard trong khoảng 30 phút.',
      'Chia sẻ mong đợi vào ngày Chủ nhật.',
    ],
    targetExpressions: ['这个周末', '打算', '先……然后……', '复习', '一边……一边……'],
    modelAnswer:
      '这个周末我打算好好休息，也安排一点时间学习中文。星期六上午，我想先在家喝一杯热茶，然后用三十分钟复习生词卡片。下午我会和朋友去公园散步，一边聊天一边拍照。星期天我想在家做一顿好吃的晚饭，晚上再听一段中文故事。这样的周末既轻松又有收获。',
    modelTranslationVi:
      'Cuối tuần này tôi dự định nghỉ ngơi thật tốt và cũng sắp xếp chút thời gian học tiếng Trung. Sáng thứ Bảy, tôi muốn uống một tách trà nóng ở nhà trước, rồi dành ba mươi phút ôn thẻ từ mới. Buổi chiều tôi sẽ đi dạo công viên với bạn, vừa trò chuyện vừa chụp ảnh. Chủ nhật tôi muốn nấu một bữa tối ngon ở nhà, tối nghe thêm một câu chuyện tiếng Trung.',
    sourceLibrary: 'HSK 3.0 Open Syllabus · HSK 2–3 写作',
  },
  {
    id: 'zh_wr_b1_ba_habit',
    language: 'zh',
    level: 'B1',
    title: '养成每天学习的好习惯 (Xây dựng thói quen học mỗi ngày)',
    taskTypeVi: 'Viết đoạn văn · HSK 4',
    prompt: '请用100到160个汉字，谈谈你是怎么安排每天的中文学习时间的，尽量用上“把”字句或一个成语。',
    promptVi: 'Viết 100–160 chữ Hán chia sẻ cách bạn sắp xếp thời gian học tiếng Trung mỗi ngày, cố gắng dùng câu chữ 把 hoặc một thành ngữ.',
    minCount: 100,
    maxCount: 160,
    outlineVi: [
      'Đặt vấn đề: Học ngoại ngữ khó nhất là duy trì mỗi ngày.',
      'Cách làm cụ thể: Chia nhỏ 20 phút, dùng câu chữ 把 (把手机放一边 / 把生词整理好).',
      'Kết luận: Dùng thành ngữ 一举两得 hoặc 半途而废.',
    ],
    targetExpressions: ['坚持', '把生词整理好', '不但……而且……', '一举两得', '半途而废'],
    modelAnswer:
      '以前我总觉得工作太忙，没有时间学中文。后来我改变了自己的方法：每天早上起床后，我先把手边的手机放远一点，专心花二十分钟背十个新词，再把难记的句子整理到复习卡片里。上班的路上，我会戴上耳机听一段中文新闻，这样既利用了零碎时间，又锻炼了听力，真是一举两得。我明白学习语言不能半途而废，只要每天坚持一点点，半年后就能看到明显的进步。',
    modelTranslationVi:
      'Trước đây tôi luôn thấy công việc quá bận, không có thời gian học tiếng Trung. Sau này tôi đổi phương pháp: mỗi sáng thức dậy, tôi đặt điện thoại ra xa trước, tập trung dành hai mươi phút thuộc mười từ mới rồi sắp xếp câu khó vào thẻ ôn tập. Trên đường đi làm, tôi đeo tai nghe nghe một đoạn tin tiếng Trung, vừa tận dụng thời gian vụn vừa luyện nghe, đúng là một công đôi việc. Tôi hiểu học ngôn ngữ không thể bỏ dở giữa chừng.',
    sourceLibrary: 'Chinese Grammar Wiki & HSK 4 写作',
  },
  {
    id: 'zh_wr_b2_open_libraries',
    language: 'zh',
    level: 'B2',
    title: '免费数字图书馆对自学者的意义 (Ý nghĩa thư viện mở với người tự học)',
    taskTypeVi: 'Nghị luận ngắn · HSK 5–6',
    prompt: '请用150到240个汉字，结合自己的体会，谈谈互联网上的免费开放资源如何改变了外语学习方式。',
    promptVi: 'Viết 150–240 chữ Hán nêu cảm nhận về việc các tài nguyên mở miễn phí trên Internet đã thay đổi cách tự học ngoại ngữ ra sao.',
    minCount: 150,
    maxCount: 240,
    outlineVi: [
      'Mở bài: Trước đây tài liệu học chất lượng khó tiếp cận.',
      'Thân bài: Tài nguyên mở (từ điển, ngữ pháp, âm thanh) giúp học chủ động theo lộ trình tuần tự.',
      'Kết bài: Nhấn mạnh kỷ luật tự học (循序渐进 / 水滴石穿).',
    ],
    targetExpressions: ['开放资源', '循序渐进', '水滴石穿', '总而言之', '至关重要'],
    modelAnswer:
      '随着互联网的发展，世界各地的免费开放教育资源彻底改变了人们学习外语的方式。过去，自学者往往需要购买昂贵的教材，也很难找到地道的听力材料。如今，只要打开开源词典、语法百科和分级阅读库，任何人都能随时获取系统化的学习内容。\n\n然而，丰富的资源本身并不等于真正的掌握。面对海量资料，学习者更需要制定清晰的目标，做到循序渐进，而不是盲目收集却从不复习。把优质内容与间隔重复结合起来，每天稳步积累，才能真正实现水滴石穿的效果。总而言之，免费图书馆为我们打开了大门，但自律和坚持依然至关重要。',
    modelTranslationVi:
      'Cùng với sự phát triển của Internet, các tài nguyên giáo dục mở miễn phí trên toàn thế giới đã thay đổi hoàn toàn cách học ngoại ngữ. Trước đây người tự học thường phải mua giáo trình đắt đỏ và khó tìm tài liệu nghe chuẩn. Ngày nay, chỉ cần mở từ điển mở, bách khoa ngữ pháp và kho đọc phân cấp, ai cũng có thể tiếp cận kiến thức hệ thống. Tuy nhiên, tài nguyên phong phú không đồng nghĩa đã nắm vững — người học cần mục tiêu rõ ràng, tuần tự tiệm tiến và kỷ luật kiên trì.',
    sourceLibrary: 'HSK 3.0 Open Syllabus · HSK 5–6 写作',
  },

  // ================= RUSSIAN (Mezhdu Nami OER / TORFL Письмо) =================
  {
    id: 'ru_wr_a1_about_me',
    language: 'ru',
    level: 'A1',
    title: 'Письмо́ но́вому дру́гу (Thư làm quen bạn mới)',
    taskTypeVi: 'Thư cá nhân · TORFL A1',
    prompt:
      'Напиши́те коро́ткое письмо́ (45–80 слов) но́вому дру́гу: расскажи́те, как вас зову́т, где вы живё́те и почему́ вы изуча́ете ру́сский язы́к.',
    promptVi:
      'Viết một bức thư ngắn (45–80 từ) gửi bạn mới: giới thiệu tên, nơi sống, sở thích và lý do bạn học tiếng Nga.',
    minCount: 45,
    maxCount: 80,
    outlineVi: [
      'Lời chào thân mật (Приве́т! / Здра́вствуй!).',
      'Giới thiệu bản thân, thành phố và việc học/làm (dùng Cách 6 với в + địa điểm).',
      'Nêu sở thích và câu hỏi ngược lại cho bạn.',
    ],
    targetExpressions: ['Приве́т!', 'Меня́ зову́т', 'Я живу́ в', 'ка́ждый день', 'До ско́рого!'],
    modelAnswer:
      'Приве́т, Анто́н!\n\nМеня́ зову́т Минь, я живу́ во Вьетна́ме и рабо́таю дизайне́ром. Я о́чень люблю́ чита́ть кни́ги, пить зелё́ный чай и слу́шать му́зыку. Неда́вно я на́чал изуча́ть ру́сский язы́к, потому́ что мне нра́вится ру́сская культу́ра и литерату́ра. Ка́ждый ве́чер я повторя́ю но́вые слова́ по ка́рточкам. А чем ты лю́бишь занима́ться в свобо́дное вре́мя?\n\nДо ско́рого!\nМинь',
    modelTranslationVi:
      'Chào Anton!\n\nMình tên là Minh, mình sống ở Việt Nam và làm nghề thiết kế. Mình rất thích đọc sách, uống trà xanh và nghe nhạc. Gần đây mình bắt đầu học tiếng Nga vì mình thích văn hóa và văn học Nga. Mỗi tối mình đều ôn từ mới bằng thẻ flashcard. Còn bạn thích làm gì vào thời gian rảnh?\n\nHẹn sớm gặp lại!\nMinh',
    sourceLibrary: 'Mezhdu Nami OER · Elementary Writing',
  },
  {
    id: 'ru_wr_b1_favorite_city',
    language: 'ru',
    level: 'B1',
    title: 'Мой люби́мый у́голок в го́роде (Góc yêu thích trong thành phố)',
    taskTypeVi: 'Mô tả & Cảm nhận · TORFL B1',
    prompt:
      'Опиши́те место в ва́шем го́роде, где вы лю́бите отдыха́ть и́ли учи́ться (80–130 слов). Расскажи́те, что там осо́бенного.',
    promptVi:
      'Mô tả một nơi trong thành phố nơi bạn thích thư giãn hoặc học tập (80–130 từ). Chia sẻ điều gì làm nơi đó đặc biệt.',
    minCount: 80,
    maxCount: 130,
    outlineVi: [
      'Giới thiệu địa điểm (quán cà phê yên tĩnh, thư viện, công viên).',
      'Mô tả không gian và thói quen của bạn tại đó (chú ý phân biệt thể động từ НСВ/СВ).',
      'Giải thích vì sao nơi này giúp bạn tập trung và có cảm hứng.',
    ],
    targetExpressions: ['обы́чно', 'споко́йная атмосфе́ра', 'повторя́ть слова́', 'по мое́му мне́нию', 'вдохновля́ет'],
    modelAnswer:
      'В моём го́роде есть небольшо́е ти́хое кафе́ ря́дом со ста́рым па́рком, куда́ я обы́чно прихожу́ по суббо́там. Там о́чень споко́йная атмосфе́ра: игра́ет мягкая му́зыка, на по́лках стоя́т кни́ги, а у окна́ часто спит ры́жий кот. Я зака́зываю ча́шку тё́плого ча́я, открыва́ю тетра́дь и спокойно повторя́ю ру́сские падежи́. В про́шлую суббо́ту я да́же написа́л там свой пе́рвый расска́з на ру́сском языке́. По мое́му мне́нию, пра́вильное ме́сто си́льно помога́ет сосредото́читься и вдохновля́ет учи́ться без стре́сса.',
    modelTranslationVi:
      'Ở thành phố của tôi có một quán cà phê nhỏ yên tĩnh cạnh công viên cũ mà tôi thường ghé vào mỗi thứ Bảy. Ở đó có bầu không khí rất êm đềm: nhạc nhẹ du dương, sách xếp trên kệ và bên cửa sổ thường có một chú mèo cam ngủ say. Tôi gọi một tách trà ấm, mở vở và thong thả ôn các cách tiếng Nga. Thứ Bảy trước tôi thậm chí đã viết truyện ngắn tiếng Nga đầu tiên ở đó.',
    sourceLibrary: 'TORFL B1 Open Corpus · Письмо',
  },
  {
    id: 'ru_wr_b2_language_learning',
    language: 'ru',
    level: 'B2',
    title: 'Эссе́: Заче́м учи́ть иностра́нные языки́ в эпо́ху ИИ?',
    taskTypeVi: 'Bài luận · TORFL B2',
    prompt:
      'Не́которые счита́ют, что совреме́нные перево́дчики де́лают изуче́ние языко́в нену́жным. Вы согла́сны? Напишите эссе́ (120–180 слов).',
    promptVi:
      'Một số người cho rằng công cụ dịch tự động khiến việc học ngoại ngữ không còn cần thiết. Bạn có đồng ý không? Viết bài luận 120–180 từ.',
    minCount: 120,
    maxCount: 180,
    outlineVi: [
      'Mở bài: Công nghệ dịch rất tiện nhưng không thay thế được giao tiếp thật.',
      'Lập luận 1: Hiểu sắc thái văn hóa, thành ngữ và sự gắn kết con người.',
      'Lập luận 2: Học ngôn ngữ rèn luyện tư duy linh hoạt.',
      'Kết luận: Công nghệ là trợ thủ học tập, không phải lý do để ngừng học.',
    ],
    targetExpressions: ['с одно́й стороны́', 'одна́ко', 'культурный контекст', 'кро́ме того́', 'таки́м о́бразом'],
    modelAnswer:
      'С одно́й стороны́, совреме́нные програ́ммы перево́да действи́тельно экономи́ят вре́мя в путеше́ствиях и делово́й перепи́ске. Одна́ко я убеждё́н, что никако́й алгори́тм не мо́жет по́лностью замени́ть живо́е владе́ние иностра́нным языко́м.\n\nВо-пе́рвых, язы́к — это не про́сто набо́р слов, а тонкий культу́рный конте́кст, ю́мор и фразеологи́змы. Когда́ вы говори́те с собесе́дником на его́ родно́м языке́, сра́зу возника́ет дове́рие и искренний интере́с. Кро́ме того́, регуля́рное изуче́ние но́вых граммати́ческих систе́м отлично трениру́ет па́мять и ги́бкость мышле́ния.\n\nТаки́м о́бразом, техноло́гии ИИ лу́чше рассматри́вать как у́много репети́тора, кото́рый помога́ет исправля́ть оши́бки, а не как причи́ну отка́зываться от саморазви́тия.',
    modelTranslationVi:
      'Một mặt, các phần mềm dịch hiện đại thực sự tiết kiệm thời gian khi du lịch và trao đổi công việc. Tuy nhiên, tôi tin chắc không thuật toán nào thay thế hoàn toàn được việc làm chủ ngoại ngữ một cách sống động. Thứ nhất, ngôn ngữ không chỉ là tập hợp từ vựng mà là ngữ cảnh văn hóa tinh tế, sự hài hước và thành ngữ. Ngoài ra, học hệ thống ngữ pháp mới giúp rèn trí nhớ và tư duy linh hoạt.',
    sourceLibrary: 'TORFL B2 Open Syllabus · Эссе',
  },

  // ================= JAPANESE (Tae Kim / JLPT 作文) =================
  {
    id: 'ja_wr_a2_my_hobby',
    language: 'ja',
    level: 'A2',
    title: 'わたしの趣味 (Sở thích của tôi)',
    taskTypeVi: 'Đoạn văn ngắn · JLPT N4',
    prompt: '100〜180文字ぐらいで、あなたの趣味といつそれをしているか書いてください。',
    promptVi: 'Viết khoảng 100–180 ký tự tiếng Nhật kể về sở thích của bạn và thời điểm bạn thường làm việc đó.',
    minCount: 90,
    maxCount: 180,
    outlineVi: [
      'Giới thiệu sở thích chính (〜ことです).',
      'Kể thời điểm và địa điểm bạn thường thực hiện.',
      'Nêu lý do bạn yêu thích hoạt động đó.',
    ],
    targetExpressions: ['わたしの趣味は', '週末に', '〜たり〜たりします', 'とても楽しいです'],
    modelAnswer:
      'わたしの趣味は静かなカフェで本を読んだり、日本語の単語を覚えたりすることです。平日は仕事が忙しいので、たいてい週末の朝に行きます。温かいお茶を飲みながら、フラッシュカードを二十枚ぐらい復習します。少しずつ読める漢字が増えていくのが、とても楽しいです。',
    modelTranslationVi:
      'Sở thích của tôi là đọc sách và học thuộc từ vựng tiếng Nhật ở quán cà phê yên tĩnh. Ngày thường công việc bận rộn nên tôi thường đi vào sáng cuối tuần. Vừa uống trà ấm tôi vừa ôn khoảng hai mươi tấm flashcard. Việc chữ Kanji đọc được tăng dần lên mỗi ngày thật rất vui.',
    sourceLibrary: "Tae Kim's Guide · JLPT N4 作文",
  },
  {
    id: 'ja_wr_b1_study_tip',
    language: 'ja',
    level: 'B1',
    title: '毎日続けるコツ (Bí quyết duy trì mỗi ngày)',
    taskTypeVi: 'Chia sẻ kinh nghiệm · JLPT N3',
    prompt: '140〜240文字で、外国語を毎日楽しく続けるための工夫を紹介してください。',
    promptVi: 'Viết 140–240 ký tự chia sẻ mẹo giúp duy trì học ngoại ngữ vui vẻ mỗi ngày.',
    minCount: 140,
    maxCount: 240,
    outlineVi: [
      'Đặt mục tiêu nhỏ vừa sức mỗi ngày.',
      'Kết hợp sở thích (âm nhạc, truyện ngắn, ghi chép).',
      'Khích lệ tinh thần kiên trì.',
    ],
    targetExpressions: ['〜ようにしています', '無理をしないで', 'おかげで', 'これからも'],
    modelAnswer:
      '外国語を毎日続けるために、わたしは最初から長い時間を決めないようにしています。無理をしないで、毎日十五分だけ声に出して読むことから始めました。また、分からない表現に出会ったらすぐカードに保存し、寝る前に見直す習慣をつけました。そのおかげで、忙しい日でも勉強が負担にならず、少しずつ自信がついてきました。これからも七転び八起きの気持ちで楽しく学びたいです。',
    modelTranslationVi:
      'Để duy trì học ngoại ngữ mỗi ngày, tôi cố gắng không đặt thời lượng quá dài ngay từ đầu. Không ép bản thân quá sức, tôi bắt đầu bằng việc đọc thành tiếng chỉ mười lăm phút mỗi ngày. Nhờ đó, ngay cả những ngày bận rộn việc học cũng không thành gánh nặng.',
    sourceLibrary: 'JLPT N3 Open Composition',
  },

  // ================= FRENCH (COERLL / DELF Rédaction) =================
  {
    id: 'fr_wr_a2_weekend_recap',
    language: 'fr',
    level: 'A2',
    title: 'Raconter un week-end agréable (Kể về một cuối tuần vui)',
    taskTypeVi: 'Thư ngắn · DELF A2',
    prompt: 'Écrivez un message (60–110 mots) à un(e) ami(e) pour raconter ce que vous avez fait le week-end dernier.',
    promptVi: 'Viết một tin nhắn (60–110 từ) kể cho bạn nghe những gì bạn đã làm vào cuối tuần trước (dùng Passé Composé).',
    minCount: 60,
    maxCount: 110,
    outlineVi: [
      'Chào bạn và mở đầu về cuối tuần vừa qua.',
      'Kể 2–3 hoạt động chính ở thì quá khứ (Passé Composé).',
      'Hỏi thăm kế hoạch cuối tuần tới của bạn.',
    ],
    targetExpressions: ['Salut !', 'Le week-end dernier', "J'ai visité", "C'était génial", 'À bientôt !'],
    modelAnswer:
      "Salut Camille !\n\nComment vas-tu ? Le week-end dernier, j'ai passé un moment très reposant. Samedi matin, je suis allé au marché avec ma sœur et nous avons acheté des croissants chauds. L'après-midi, j'ai lu un chapitre en français dans un petit café tranquille. Dimanche, j'ai cuisiné un dîner maison pour mes amis. C'était génial ! Et toi, qu'est-ce que tu as fait ?\n\nÀ bientôt,\nLinh",
    modelTranslationVi:
      'Chào Camille!\n\nBạn khỏe không? Cuối tuần trước mình đã có khoảng thời gian rất thư thái. Sáng thứ Bảy mình đi chợ với chị gái và tụi mình mua bánh sừng bò nóng hổi. Buổi chiều mình đọc một chương sách tiếng Pháp ở quán cà phê nhỏ yên tĩnh. Chủ nhật mình nấu bữa tối tại nhà cho bạn bè. Tuyệt lắm luôn!',
    sourceLibrary: 'COERLL Français Interactif · DELF A2',
  },
  {
    id: 'fr_wr_b1_opinion_reading',
    language: 'fr',
    level: 'B1',
    title: 'Essai court : Lire sur papier ou sur écran ?',
    taskTypeVi: 'Nghị luận ngắn · DELF B1',
    prompt: 'Préférez-vous apprendre une langue avec des livres papier ou des outils numériques ? Expliquez votre choix (100–160 mots).',
    promptVi: 'Bạn thích học ngoại ngữ bằng sách giấy hay công cụ số hơn? Giải thích lựa chọn của bạn (100–160 từ).',
    minCount: 100,
    maxCount: 160,
    outlineVi: [
      'Giới thiệu sự kết hợp giữa sách giấy và công cụ số.',
      'Ưu điểm của công cụ số (âm thanh, flashcard SRS, sửa lỗi nhanh).',
      'Ưu điểm của sách giấy và kết luận cân bằng.',
    ],
    targetExpressions: ['À mon avis', "D'une part", "D'autre part", 'En conclusion'],
    modelAnswer:
      "À mon avis, la meilleure méthode consiste à combiner les outils numériques et la lecture sur papier. D'une part, les applications modernes offrent un accès immédiat à la prononciation native, aux cartes de répétition espacée et à des ressources gratuites du monde entier. Cela rend la révision quotidienne beaucoup plus pratique dans les transports. D'autre part, lire un livre papier le soir repose les yeux et aide à se concentrer profondément sans distractions. En conclusion, utiliser le numérique pour la pratique active et le papier pour la lecture longue permet de progresser plus sereinement.",
    modelTranslationVi:
      'Theo tôi, phương pháp tốt nhất là kết hợp công cụ số và đọc sách giấy. Một mặt, ứng dụng hiện đại mang lại phát âm bản xứ tức thì, thẻ lặp lại ngắt quãng và tài nguyên miễn phí khắp thế giới. Mặt khác, đọc sách giấy buổi tối giúp dịu mắt và tập trung sâu không bị phân tâm.',
    sourceLibrary: 'DELF B1 Open Syllabus',
  },

  // ================= KOREAN (TOPIK 쓰기) =================
  {
    id: 'ko_wr_a2_daily_korean',
    language: 'ko',
    level: 'A2',
    title: '나의 한국어 공부 방법 (Cách học tiếng Hàn của tôi)',
    taskTypeVi: 'Đoạn văn ngắn · TOPIK I–II',
    prompt: '80~160자 정도로 본인의 한국어 공부 방법과 목표를 소개해 보세요.',
    promptVi: 'Viết khoảng 80–160 ký tự giới thiệu cách học tiếng Hàn và mục tiêu của bạn.',
    minCount: 80,
    maxCount: 160,
    outlineVi: [
      'Giới thiệu thời gian học mỗi ngày.',
      'Kể hoạt động cụ thể (nghe, flashcard, viết câu ngắn).',
      'Nêu mục tiêu tương lai.',
    ],
    targetExpressions: ['매일 아침', '플래시카드로', '열심히', '목표는'],
    modelAnswer:
      '저는 매일 아침 20분씩 한국어를 열심히 공부해요. 먼저 플래시카드로 새 단어 10개를 외우고, 짧은 예문을 소리 내어 읽어요. 저녁에는 한국어 팟캐스트를 들으면서 발음을 따라 해요. 올해 저의 목표는 한국 친구와 자연스럽게 대화하는 거예요.',
    modelTranslationVi:
      'Mỗi sáng tôi đều chăm chỉ học tiếng Hàn 20 phút. Trước tiên tôi thuộc 10 từ mới bằng flashcard rồi đọc to các câu ví dụ ngắn. Buổi tối tôi nghe podcast tiếng Hàn và nhại theo phát âm. Mục tiêu năm nay của tôi là trò chuyện tự nhiên với bạn người Hàn.',
    sourceLibrary: 'Open Korean Grammar · TOPIK 쓰기',
  },
  {
    id: 'ko_wr_b1_habit_essay',
    language: 'ko',
    level: 'B1',
    title: '꾸준한 습관의 힘 (Sức mạnh của thói quen đều đặn)',
    taskTypeVi: 'Bài viết trung cấp · TOPIK II',
    prompt: '140~240자로 작은 습관을 매일 실천하는 것이 왜 중요한지 자신의 생각을 쓰세요.',
    promptVi: 'Viết 140–240 ký tự trình bày suy nghĩ vì sao duy trì thói quen nhỏ hằng ngày lại quan trọng.',
    minCount: 140,
    maxCount: 240,
    outlineVi: [
      'Khẳng định thói quen nhỏ dễ bắt đầu hơn mục tiêu quá lớn.',
      'Ví dụ thực tế từ việc học ngoại ngữ.',
      'Kết luận khích lệ sự kiên trì.',
    ],
    targetExpressions: ['왜냐하면', '예를 들어', '조금씩', '따라서'],
    modelAnswer:
      '큰 목표를 이루기 위해서는 매일 실천할 수 있는 작은 습관이 가장 중요합니다. 왜냐하면 처음부터 무리한 계획을 세우면 금방 지쳐서 포기하기 쉽기 때문입니다. 예를 들어 하루에 단어 다섯 개만 복습해도 일 년이 지나면 큰 실력이 됩니다. 따라서 부담 없는 작은 행동을 꾸준히 이어 가는 것이 성공의 지름길입니다.',
    modelTranslationVi:
      'Để đạt mục tiêu lớn, thói quen nhỏ thực hiện được mỗi ngày là quan trọng nhất. Bởi vì lập kế hoạch quá sức ngay từ đầu sẽ dễ mệt mỏi và bỏ cuộc. Ví dụ chỉ ôn năm từ mỗi ngày, sau một năm sẽ tạo nên năng lực lớn.',
    sourceLibrary: 'TOPIK II Open Writing Guide',
  },

  // ================= SPANISH (Open Textbook Library / DELE) =================
  {
    id: 'es_wr_a2_mi_semana',
    language: 'es',
    level: 'A2',
    title: 'Un correo sobre mi semana (Email kể về tuần của tôi)',
    taskTypeVi: 'Email thân mật · DELE A2',
    prompt: 'Escribe un correo corto (60–110 palabras) a un amigo contando cómo organizas tu semana y cómo practicas español.',
    promptVi: 'Viết một email ngắn (60–110 từ) kể với bạn cách bạn sắp xếp tuần làm việc và luyện tiếng Tây Ban Nha.',
    minCount: 60,
    maxCount: 110,
    outlineVi: [
      'Lời chào thân thiện.',
      'Kể lịch trình các ngày trong tuần và giờ học tiếng Tây Ban Nha.',
      'Hỏi thăm bạn và lời kết.',
    ],
    targetExpressions: ['¡Hola!', 'Todos los días', 'por la mañana', 'me encanta', '¡Un abrazo!'],
    modelAnswer:
      '¡Hola, Sofía!\n\n¿Qué tal todo? Te escribo para contarte mi nueva rutina. Todos los días me levanto temprano y estudio español veinte minutos por la mañana con un café. Primero repaso mis tarjetas de vocabulario y luego escucho un diálogo corto. Por la tarde trabajo y camino en el parque. Me encanta este ritmo porque aprendo sin estrés. ¿Cómo va tu semana?\n\n¡Un abrazo!\nAn',
    modelTranslationVi:
      'Chào Sofía!\n\nMọi thứ thế nào rồi? Mình viết để kể bạn nghe thói quen mới của mình. Mỗi ngày mình dậy sớm và học tiếng Tây Ban Nha hai mươi phút buổi sáng cùng tách cà phê. Trước tiên mình ôn thẻ từ vựng rồi nghe một đoạn hội thoại ngắn. Mình rất thích nhịp độ này vì học không hề căng thẳng.',
    sourceLibrary: 'Open Textbook Library · Spanish OER A2',
  },
  {
    id: 'es_wr_b1_travel_language',
    language: 'es',
    level: 'B1',
    title: 'Opinión: Aprender idiomas abre nuevas culturas',
    taskTypeVi: 'Bài luận ngắn · DELE B1',
    prompt: 'Escribe un texto de opinión (100–160 palabras) explicando por qué aprender un idioma extranjero cambia nuestra forma de ver el mundo.',
    promptVi: 'Viết một đoạn văn nêu quan điểm (100–160 từ) giải thích vì sao học ngoại ngữ thay đổi cách chúng ta nhìn thế giới.',
    minCount: 100,
    maxCount: 160,
    outlineVi: [
      'Nêu quan điểm chính.',
      'Đưa dẫn chứng về giao tiếp, âm nhạc, sách báo bản xứ.',
      'Tóm lại giá trị lâu dài.',
    ],
    targetExpressions: ['En mi opinión', 'además', 'sin embargo', 'en definitiva'],
    modelAnswer:
      'En mi opinión, aprender un idioma extranjero es mucho más que memorizar reglas gramaticales: es abrir una ventana hacia otra cultura. Cuando comprendemos las expresiones cotidianas de otro país, empezamos a entender su historia, su humor y su forma de relacionarse. Además, hablar el idioma local al viajar transforma completamente la experiencia, porque permite conversaciones sinceras con las personas del lugar. Sin embargo, alcanzar fluidez requiere paciencia y constancia diaria. En definitiva, cada palabra nueva que aprendemos amplía nuestra empatía y nuestra visión del mundo.',
    modelTranslationVi:
      'Theo quan điểm của tôi, học một ngoại ngữ không chỉ là học thuộc quy tắc ngữ pháp mà là mở ra cánh cửa đến với nền văn hóa khác. Khi hiểu các cách diễn đạt đời thường, ta bắt đầu hiểu lịch sử, sự hài hước và cách giao tiếp của họ.',
    sourceLibrary: 'Instituto Cervantes DELE B1',
  },
];
