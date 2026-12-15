import type { Character, Script, Shot } from '../../shared/schemas';
import { DEFAULT_PROJECT_STYLE, ScriptSchema } from '../../shared/schemas';

export interface SampleScriptPreset {
  id: string;
  title: string;
  subtitle: string;
  comboId: string;
  topicPack: string;
  storyFormula: string;
  recommendedCharacters?: readonly Character[];
  script: Script;
}

function makeStickChar(id: string, name: string, topStyle: 'lab-coat' | 'royal-cape', hair = '#18181b'): Character {
  return {
    id,
    name,
    seed: id.length * 137 + 42,
    rigStyle: 'stick-sticker',
    stickerOutline: true,
    gender: 'male',
    ageGroup: 'adult',
    voiceId: 'auto',
    parts: {
      hairStyle: 'spiky',
      facialHair: 'none',
      accessory: topStyle === 'royal-cape' ? 'crown' : 'glasses',
      topStyle,
      bottomStyle: 'long-pants',
      footwearStyle: 'sneakers',
    },
    palette: {
      skin: '#fde2c4',
      hair,
      shirt: topStyle === 'royal-cape' ? '#dc2626' : '#f8fafc',
      pants: '#1e293b',
      shoes: '#18181b',
      accent: '#facc15',
    },
    proportions: { heightScale: 1, headScale: 1, shoulderScale: 1 },
  };
}

function makeBoongChar(id: string, name: string, shirt: string): Character {
  return {
    id,
    name,
    seed: 2026,
    rigStyle: 'boong-v2',
    stickerOutline: false,
    gender: 'male',
    ageGroup: 'young',
    voiceId: 'auto',
    parts: {
      hairStyle: 'short-neat',
      facialHair: 'none',
      accessory: 'none',
      topStyle: 'jacket',
      bottomStyle: 'long-pants',
      footwearStyle: 'sneakers',
    },
    palette: {
      skin: '#ffffff',
      hair: '#18181b',
      shirt,
      pants: '#334155',
      shoes: '#18181b',
      accent: '#facc15',
    },
    proportions: { heightScale: 1, headScale: 1, shoulderScale: 1 },
  };
}

function buildTenBeatShots(params: {
  speaker: string;
  bgMain: string;
  bgAlt: string;
  bgData: string;
  propMain: string;
  propAlt: string;
  beats: Array<{
    title: string;
    text: string;
    look?: string;
    cameraAngle?: 'eye-level' | 'low-angle' | 'high-angle';
    shotSize?: 'wide' | 'medium' | 'close-up';
    explainerTitle?: string;
    hud?: string;
    freeze?: number;
  }>;
}): Shot[] {
  return params.beats.map((beat, idx) => {
    const code = `SH${String(idx + 1).padStart(3, '0')}`;
    const isData = Boolean(beat.explainerTitle);
    const backgroundId = isData ? params.bgData : idx % 2 === 0 ? params.bgMain : params.bgAlt;
    const isCafe = idx % 3 === 0;
    return {
      id: code,
      title: beat.title,
      backgroundId,
      look: beat.look ?? (isData ? 'diagram-math' : idx % 3 === 1 ? 'painted-depth' : 'classic'),
      camera: idx % 2 === 0 ? 'pan-right' : 'zoom-in',
      cameraAngle: beat.cameraAngle ?? (idx % 3 === 0 ? 'low-angle' : 'eye-level'),
      shotSize: beat.shotSize ?? (idx % 2 === 0 ? 'medium' : 'wide'),
      transition: idx === 0 ? 'cut' : 'paper-wipe',
      freezeAtRatio: beat.freeze,
      freezeDurationMs: beat.freeze ? 650 : undefined,
      hudBadges: beat.hud
        ? [{ text: beat.hud, tone: 'yellow', position: 'top-right', fromRatio: 0.1, untilRatio: 0.95 }]
        : undefined,
      characters: [
        {
          characterId: params.speaker,
          slot: 'center',
          facing: idx % 2 === 0 ? 'right' : 'left',
          initialPose: 'talk',
          initialEmotion: 'neutral',
          scale: 1,
          motion: 'none',
          startAtMs: 0,
        },
      ],
      props: [
        {
          propId: isCafe ? params.propMain : params.propAlt,
          layer: 'mid',
          x: 680,
          y: 1260,
          scale: 0.95,
          motion: 'float',
          startAtMs: 0,
          glow: idx === 0 || idx === 1,
          stickerOutline: idx === 0 || idx === 1,
          attachTo: isCafe ? { characterId: params.speaker, anchor: 'hand-right', offsetX: 0, offsetY: 0 } : undefined,
          throwOutAtRatio: beat.freeze ? 0.72 : undefined,
        },
      ],
      explainer: beat.explainerTitle
        ? {
            type: 'compare',
            title: beat.explainerTitle,
            unit: '%',
            items: [
              { label: 'Mức cũ', value: 25, color: '#38BDF8' },
              { label: 'Biến động mới', value: 92, color: '#F59E0B' },
            ],
          }
        : undefined,
      lines: [
        {
          speaker: params.speaker,
          text: beat.text,
          emotion: idx % 2 === 0 ? 'happy' : 'thinking',
          pose: 'talk',
          sweatDrop: idx % 4 === 2,
          emotionShifts: [{ atRatio: 0.55, emotion: idx % 2 === 0 ? 'star-eyes' : 'shocked', pose: 'point' }],
        },
      ],
    };
  });
}

const ELECTRICITY_SCRIPT: Script = ScriptSchema.parse({
  version: '3.2',
  meta: {
    topic: 'Lịch sử phát minh điện và bình tích điện Leyden trong 60 giây',
    language: 'vi',
    targetDurationMs: 64000,
    seed: 2026,
  },
  style: {
    ...DEFAULT_PROJECT_STYLE,
    primaryLook: 'classic',
    allowedLooks: ['classic', 'diagram-math', 'painted-depth'],
    topicPack: 'bite-knowledge',
    storyFormula: 'true-process-beats',
    music: { pack: 'music-dramatic-tension', volume: 0.18, seed: 42 },
    sceneQuality: 'enhanced',
  },
  claims: [
    {
      text: 'Bình tích điện Leyden thế kỷ 18 giúp lưu giữ tĩnh điện đủ mạnh để tạo tia lửa rõ rệt.',
      source: 'Bảo tàng Khoa học Lịch sử Teylers',
      verified: true,
    },
  ],
  shots: buildTenBeatShots({
    speaker: 'nha-phat-minh',
    bgMain: 'inventor-workshop',
    bgAlt: 'palace-hall',
    bgData: 'studio-board',
    propMain: 'leyden-jar',
    propAlt: 'amber-spark',
    beats: [
      { title: 'Cú giật điện đầu tiên', text: 'Ngày xưa người ta từng tưởng tia sét chỉ là phép màu cho đến khi một chiếc bình thủy tinh thay đổi tất cả mọi thứ trong phòng thí nghiệm.', hud: '⚡ 1745' },
      { title: 'Khối hổ phách phát sáng', text: 'Bắt đầu từ khối hổ phách cọ xát tạo ra tia tĩnh điện nhỏ xíu hút được sợi rơm nhẹ bay lơ lửng ngay trên mặt bàn thí nghiệm.', look: 'painted-depth' },
      { title: 'Bình Leyden ra đời', text: 'Khoan đã, điều bất ngờ là khi bọc lá kim loại quanh bình thủy tinh chứa nước, lượng điện tích bỗng dồn lại mạnh gấp nhiều lần bình thường.', freeze: 0.55, hud: '⏸ KHOAN ĐÃ!' },
      { title: 'So sánh năng lượng tích tụ', text: 'Nhờ cấu tạo tụ điện sơ khai này mà tia lửa điện phóng ra sáng rực gấp hơn chín mươi phần trăm so với thanh thủy tinh cọ tay thông thường.', explainerTitle: 'Mức tích tụ điện tích tương đối' },
      { title: 'Thử nghiệm trước hoàng gia', text: 'Các nhà khoa học liền mang bình Leyden trình diễn trước cả trăm người nắm tay nhau thành vòng tròn dài để cùng cảm nhận dòng điện truyền qua tức thì.' },
      { title: 'Pin cột Volta nối tiếp', text: 'Vài thập kỷ sau, Volta xếp chồng các đĩa đồng và kẽm xen kẽ vải thấm muối để tạo thành nguồn dòng điện liên tục đầu tiên trên thế giới.', look: 'painted-depth' },
      { title: 'Máy phát điện Faraday', text: 'Rồi Faraday chứng minh chỉ cần quay cuộn dây qua nam châm là tự động sinh ra dòng điện chạy đều không cần cọ xát tĩnh điện nữa.', explainerTitle: 'Hiệu suất phát điện liên tục' },
      { title: 'Truyền tải qua trạm biến áp', text: 'Từ một cái bình nhỏ xíu trong phòng tối, loài người xây nên cả mạng lưới trạm biến áp truyền điện thắp sáng toàn bộ thành phố hiện đại.' },
      { title: 'Nhịp sống rực sáng hôm nay', text: 'Mỗi lần bạn bật công tắc đèn hay sạc điện thoại vào buổi tối, thực ra bạn đang dùng kết quả của hàng trăm năm thí nghiệm đầy tò mò đó.' },
      { title: 'Tổng kết tinh thần khám phá', text: 'Hãy giữ thói quen đặt câu hỏi tò mò mỗi ngày vì đôi khi một thí nghiệm nhỏ trên bàn làm việc cũng đủ mở ra cả kỷ nguyên mới.' },
    ],
  }),
});

const EARTH_STOPS_SCRIPT: Script = ScriptSchema.parse({
  version: '3.2',
  meta: {
    topic: 'Điều gì xảy ra nếu Trái Đất phanh gấp 5 giây?',
    language: 'vi',
    targetDurationMs: 64000,
    seed: 3001,
  },
  style: {
    ...DEFAULT_PROJECT_STYLE,
    primaryLook: 'painted-depth',
    allowedLooks: ['painted-depth', 'diagram-math', 'classic'],
    topicPack: 'bite-knowledge',
    storyFormula: 'weird-choice-right',
    music: { pack: 'music-upbeat-story', volume: 0.18, seed: 12 },
    sceneQuality: 'enhanced',
  },
  claims: [
    {
      text: 'Tốc độ tự quay của Trái Đất tại vùng xích đạo đạt khoảng 1.670 km/h.',
      source: 'NASA Earth Fact Sheet',
      verified: true,
    },
  ],
  shots: buildTenBeatShots({
    speaker: 'boong-v2',
    bgMain: 'cafe',
    bgAlt: 'street',
    bgData: 'studio-board',
    propMain: 'tea-mug-closeup',
    propAlt: 'earth',
    beats: [
      { title: 'Nếu Trái Đất phanh gấp', text: 'Tưởng tượng bạn đang ngồi uống trà đá yên bình thì Trái Đất bỗng đạp phanh đứng khựng lại đúng năm giây giữa vũ trụ bao la.', hud: '⏱ 05 GIÂY', freeze: 0.5 },
      { title: 'Vận tốc xích đạo khổng lồ', text: 'Khoan đã, bạn có biết ngay lúc này mặt đất dưới chân chúng ta tại xích đạo đang quay vèo vèo với tốc độ một nghìn sáu trăm bảy mươi cây số giờ không.', hud: '1.670 KM/H' },
      { title: 'Quán tính ly trà văng đi', text: 'Chỉ vì bầu khí quyển và mọi vật trên mặt đất vẫn giữ nguyên quán tính lao về phía đông nên cốc nước trên bàn bay vọt mất hút ngay lập tức.' },
      { title: 'Biểu đồ lực quán tính', text: 'So với phanh xe buýt đô thị, cú phanh hành tinh tạo gia tốc trượt ngang cực mạnh khiến toàn bộ công trình không gắn chặt đều bay khỏi mặt nền.', explainerTitle: 'Gia tốc trượt ngang tại xích đạo' },
      { title: 'Siêu bão gió cuốn mái tôn', text: 'Khối không khí khổng lồ tiếp tục lao đi tạo nên những cơn gió siêu thanh thổi bay mái nhà và quét rạp hàng cây dọc theo đại lộ rộng.' },
      { title: 'Sóng thần đại dương dâng tràn', text: 'Còn nước biển ở các đại dương dồn ứ thành bức tường sóng khổng lồ cao vượt cả ngọn hải đăng tràn sâu vào các vùng đất liền ven biển.' },
      { title: 'Độ lệch trọng lực vùng cực', text: 'Điều kỳ lạ là càng đi gần về hai cực Bắc và Nam thì vận tốc quay càng giảm dần nên khu vực gần cực lại ít chịu lực văng ngang hơn hẳn.', explainerTitle: 'Ảnh hưởng quán tính theo vĩ độ' },
      { title: 'Đêm và ngày đóng băng', text: 'Khi hành tinh ngừng quay hẳn một nửa địa cầu chìm vào ban ngày thiêu đốt còn nửa kia đóng băng lạnh buốt kéo dài nửa năm ròng.' },
      { title: 'Boong tỉnh dậy trên quán quen', text: 'May quá, Trái Đất có khối lượng khổng lồ nên không thể phanh đột ngột như xe buýt được, ly cà phê của chúng ta vẫn an toàn tuyệt đối trên bàn gỗ.' },
      { title: 'Lời nhắn cuối video', text: 'Nếu thấy thú vị hãy bình luận xem món đồ nào trên bàn nhà bạn sẽ bay đầu tiên nếu quán tính đột ngột nổi loạn nhé.' },
    ],
  }),
});

const NIGHT_HEALING_SCRIPT: Script = ScriptSchema.parse({
  version: '3.2',
  meta: {
    topic: '2 giờ sáng vẫn thức: Tâm lý mệt vì so sánh bản thân',
    language: 'vi',
    targetDurationMs: 62000,
    seed: 4099,
  },
  style: {
    ...DEFAULT_PROJECT_STYLE,
    primaryLook: 'painted-depth',
    allowedLooks: ['painted-depth', 'classic', 'diagram-math'],
    topicPack: 'mental-wellness',
    storyFormula: 'problem-agitate-solve',
    music: { pack: 'music-lofi-daily', volume: 0.2, seed: 88 },
    sceneQuality: 'enhanced',
  },
  claims: [
    {
      text: 'Thiếu ngủ và lướt mạng xã hội khuya làm tăng cảm giác lo âu do so sánh xã hội.',
      source: 'Sleep Foundation Review',
      verified: true,
    },
  ],
  shots: buildTenBeatShots({
    speaker: 'boong-night',
    bgMain: 'phong-tro',
    bgAlt: 'living-room',
    bgData: 'studio-board',
    propMain: 'tea-mug-closeup',
    propAlt: 'smartphone',
    beats: [
      { title: 'Ánh sáng màn hình lúc khuya', text: 'Hai giờ sáng rồi mà mắt vẫn mở thao láo nhìn ánh sáng xanh từ điện thoại, đầu óc cứ tự hỏi sao bạn bè xung quanh ai cũng đi nhanh thế.', hud: '🌙 02:00 AM' },
      { title: 'Bẫy highlight của mạng xã hội', text: 'Thực ra chúng ta đang lấy đoạn hậu trường đầy lộn xộn của bản thân để mang ra so sánh với đoạn phim đẹp nhất người khác vừa cắt ghép đăng lên.' },
      { title: 'Chậm lại một nhịp thở', text: 'Cầm một tách trà ấm lên hít sâu một hơi, bạn sẽ nhận ra không phải ai cũng cần chạy chung một vạch đích và một đồng hồ tốc độ giống hệt nhau.' },
      { title: 'Áp lực ban đêm vs ban ngày', text: 'Khoa học cho thấy sau nửa đêm vùng kiểm soát lo âu dễ bị kích hoạt mạnh hơn gấp đôi khiến những chuyện nhỏ cũng phóng đại thành nỗi sợ lớn.', explainerTitle: 'Mức lo âu cảm nhận theo khung giờ' },
      { title: 'Đèn bàn vàng ấm góc phòng', text: 'Thay vì cuộn trang tin vô tận, hãy bật một ngọn đèn vàng dịu nhẹ rồi viết nhanh ba việc nhỏ nhất bạn đã làm trọn vẹn trong ngày hôm nay.' },
      { title: 'Góc trọ nhỏ bình yên', text: 'Căn phòng trọ đơn sơ có thể chưa rộng lớn như mơ ước nhưng vẫn là nơi che nắng mưa tử tế giúp bạn nạp lại năng lượng mỗi tối muộn.' },
      { title: 'Giá trị tích lũy từng bước', text: 'Mỗi ngày chỉ cần tiến thêm một phần trăm nhỏ hơn chính mình của hôm qua là đủ để sau một năm mọi thứ đổi khác hoàn toàn rồi.', explainerTitle: 'Hiệu ứng tích lũy kiên trì 1%' },
      { title: 'Buông điện thoại sang một bên', text: 'Bây giờ hãy đặt chiếc điện thoại úp xuống góc bàn gỗ, thả lỏng đôi vai và cho phép bản thân được nghỉ ngơi thật sự không áy náy nữa.' },
      { title: 'Nụ cười nhẹ nhõm', text: 'Ngày mai mặt trời vẫn mọc đúng giờ, việc còn dang dở cứ để sáng mai tỉnh táo giải quyết sẽ nhẹ nhàng và hiệu quả hơn rất nhiều.' },
      { title: 'Chúc ngủ ngon từ Boong', text: 'Nếu đêm nay bạn cũng đang thức vì một nỗi lo mơ hồ nào đó, chúc bạn sớm ngủ một giấc thật sâu và dịu dàng với chính mình hơn nhé.' },
    ],
  }),
});

const FINANCE_SCRIPT: Script = ScriptSchema.parse({
  version: '3.2',
  meta: {
    topic: '3 bẫy chi tiêu nhỏ khiến ví tiền bốc hơi cuối tháng',
    language: 'vi',
    targetDurationMs: 63000,
    seed: 5120,
  },
  style: {
    ...DEFAULT_PROJECT_STYLE,
    primaryLook: 'classic',
    allowedLooks: ['classic', 'diagram-math', 'painted-depth'],
    topicPack: 'personal-finance',
    storyFormula: 'myth-vs-fact',
    music: { pack: 'music-minimal-pulse', volume: 0.18, seed: 55 },
    sceneQuality: 'enhanced',
  },
  claims: [
    {
      text: 'Chi tiêu vặt lặp lại mỗi ngày có thể chiếm tới 15–20% tổng chi phí sinh hoạt tháng.',
      source: 'Khảo sát thói quen tiêu dùng trẻ',
      verified: true,
    },
  ],
  shots: buildTenBeatShots({
    speaker: 'boong-fin',
    bgMain: 'tra-da-via-he',
    bgAlt: 'office',
    bgData: 'studio-board',
    propMain: 'coffee-cup',
    propAlt: 'wallet',
    beats: [
      { title: 'Ví mỏng dù không mua đồ lớn', text: 'Rõ ràng cả tháng chẳng mua sắm món nào đắt tiền thế mà cứ đến ngày hai mươi lăm là tài khoản ngân hàng lại báo động đỏ trống trơn.', hud: '💸 BÁO ĐỘNG' },
      { title: 'Cà phê sáng và phí ship', text: 'Thủ phạm đầu tiên là những cốc nước bốn mươi nghìn cộng phí giao hàng mỗi trưa tưởng nhỏ xíu nhưng cộng dồn cả tháng lại hóa ra rất lớn.' },
      { title: 'So sánh khoản nhỏ cộng dồn', text: 'Chỉ cần cắt giảm một nửa số lần đặt đồ ăn tiện lợi là cuối tháng bạn giữ lại được gần hai triệu đồng để bỏ ống heo tiết kiệm rồi.', explainerTitle: 'Chi phí tiện lợi cộng dồn 30 ngày' },
      { title: 'Bẫy gói đăng ký tự động gia hạn', text: 'Thủ phạm thứ hai là mấy ứng dụng xem phim hoặc chỉnh ảnh đăng ký dùng thử xong quên hủy nên tháng nào thẻ cũng tự động trừ tiền êm ru.', freeze: 0.5, hud: '⏸ KIỂM TRA THẺ!' },
      { title: 'Hiệu ứng săn sale nửa đêm', text: 'Thủ phạm thứ ba là thói quen lướt giỏ hàng lúc nửa đêm thấy mã giảm giá sắp hết hạn liền bấm mua luôn món đồ chẳng thực sự cần dùng.' },
      { title: 'Quy tắc chờ 48 giờ', text: 'Cách khắc phục cực dễ là áp dụng quy tắc chờ bốn mươi tám tiếng trước khi thanh toán bất kỳ món đồ nào không nằm trong danh sách cần thiết.' },
      { title: 'Tỷ lệ phân bổ ví thông minh', text: 'Khi vừa nhận lương hãy tách ngay phần tiết kiệm sang một tài khoản riêng biệt trước rồi mới tính toán phần chi tiêu hàng tuần còn lại.', explainerTitle: 'Tỷ lệ phân bổ ngân sách an toàn' },
      { title: 'Uống trà đá vỉa hè vui vẻ', text: 'Bạn không cần sống kham khổ cắt hết niềm vui mà chỉ cần biết đồng tiền của mình đang chảy đi đâu thay vì trôi tuột trong vô thức.' },
      { title: 'Heo đất đầy dần mỗi tuần', text: 'Cảm giác nhìn quỹ dự phòng tăng lên từng tuần tạo ra sự an tâm rất lớn giúp bạn tự tin hơn trước mọi biến cố bất ngờ trong công việc.' },
      { title: 'Kiểm tra app ngân hàng ngay', text: 'Thử mở ứng dụng ngân hàng kiểm tra ba giao dịch nhỏ nhất tuần qua xem bạn có bất ngờ với tổng số tiền đã chi không nhé.' },
    ],
  }),
});

export const SAMPLE_SCRIPTS_V32: readonly SampleScriptPreset[] = [
  {
    id: 'sample-electricity-shorts',
    title: 'Lịch sử Phát minh Điện (Stick-Sticker 2.5D)',
    subtitle: 'Bình Leyden, Volta, Faraday với đạo cụ phát sáng & viền sticker',
    comboId: 'science-shorts',
    topicPack: 'bite-knowledge',
    storyFormula: 'true-process-beats',
    recommendedCharacters: [
      makeStickChar('nha-phat-minh', 'Nhà phát minh', 'lab-coat'),
      makeStickChar('linh-hoang-gia', 'Lính Hoàng gia', 'royal-cape', '#ca8a04'),
    ],
    script: ELECTRICITY_SCRIPT,
  },
  {
    id: 'boong-earth-stops-v2',
    title: 'Trái Đất Phanh Gấp 5 Giây (Boong V2)',
    subtitle: 'Freeze-frame, HUD Comic & khóa tay cầm cốc trà quán tính',
    comboId: 'boong-top5',
    topicPack: 'bite-knowledge',
    storyFormula: 'weird-choice-right',
    recommendedCharacters: [makeBoongChar('boong-v2', 'Boong', '#8b95a8')],
    script: EARTH_STOPS_SCRIPT,
  },
  {
    id: 'boong-night-healing',
    title: '2 Giờ Sáng Vẫn Thức (TikTok Healing)',
    subtitle: 'Chuyện đêm muộn tâm lý người trẻ + ánh sáng trầm ấm',
    comboId: 'tiktok-healing',
    topicPack: 'mental-wellness',
    storyFormula: 'problem-agitate-solve',
    recommendedCharacters: [makeBoongChar('boong-night', 'Boong', '#8b95a8')],
    script: NIGHT_HEALING_SCRIPT,
  },
  {
    id: 'boong-finance-habits',
    title: '3 Bẫy Chi Tiêu Nhỏ Cuối Tháng (16:9 / 9:16)',
    subtitle: 'Kể chuyện đời thường + biểu đồ so sánh trực quan',
    comboId: 'finance-story',
    topicPack: 'personal-finance',
    storyFormula: 'myth-vs-fact',
    recommendedCharacters: [makeBoongChar('boong-fin', 'Boong', '#2563eb')],
    script: FINANCE_SCRIPT,
  },
];
