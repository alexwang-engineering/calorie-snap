// Two interface languages: Chinese (the original) and English.
// The Chinese string is the key, so the source stays readable and a missing
// translation falls back to Chinese instead of showing a blank.

export type Lang = 'zh' | 'en'

const LANG_KEY = 'cs_lang'

function detectLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY)
    if (saved === 'zh' || saved === 'en') return saved
  } catch {
    // storage unavailable — fall through to the browser language
  }
  const browser = typeof navigator !== 'undefined' ? navigator.language ?? '' : ''
  return browser.toLowerCase().startsWith('zh') ? 'zh' : 'en'
}

export const LANG: Lang = detectLang()

export const DATE_LOCALE = LANG === 'zh' ? 'zh-CN' : 'en-GB'

/** Saves the choice and reloads, because labels are resolved at module load. */
export function switchLang(next: Lang) {
  try {
    localStorage.setItem(LANG_KEY, next)
  } catch {
    // ignore — the reload below will fall back to the browser language
  }
  window.location.reload()
}

const EN: Record<string, string> = {
  // meals
  '早餐': 'Breakfast',
  '午餐': 'Lunch',
  '晚餐': 'Dinner',
  '加餐': 'Snack',
  // greetings
  '夜深了': 'Good evening',
  '早上好': 'Good morning',
  '中午好': 'Good afternoon',
  '下午好': 'Good afternoon',
  '晚上好': 'Good evening',
  '，': ', ',
  // top bar and dashboard
  '编辑个人信息与目标': 'Edit your details and goals',
  '设置目标': 'Set goals',
  '今日总览': 'Today at a glance',
  '今天还可以吃': 'Left to eat today',
  '今天已超出': 'Over today by',
  '已摄入': 'Eaten',
  '目标': 'Goal',
  ' · 从下方添加第一餐': ' · add your first meal below',
  '蛋白质': 'Protein',
  '蛋白': 'Protein',
  '碳水': 'Carbs',
  '脂肪': 'Fat',
  '还差 {n}g': '{n}g to go',
  '超出 {n}g': '{n}g over',
  // add food
  '添加食物': 'Add food',
  '添加到': 'Add to',
  '最近吃过的食物': 'Foods you ate recently',
  '最近吃过，快速添加': 'Eaten recently — add again',
  '取消收藏 {name}': 'Remove {name} from favourites',
  '收藏 {name}': 'Add {name} to favourites',
  '拍照识别': 'Photo',
  '拍一张食物照片，先估算，再由你确认。': 'Take a photo of the food. The app estimates it and you confirm.',
  '扫条码': 'Scan barcode',
  '适合蛋白粉、牛奶、酸奶、能量棒等包装食品。': 'For packaged food such as milk, yoghurt or protein bars.',
  '搜索食物': 'Search food',
  '查找鸡胸肉、米饭、牛奶等常见食物。': 'Look up common foods such as chicken breast, rice or milk.',
  '手动输入': 'Enter by hand',
  '适合自制餐、外卖或数据库找不到的食物。': 'For home cooking, takeaway or anything the database lacks.',
  '描述餐食': 'Describe a meal',
  '用一句话描述吃了什么，AI 拆分成多条并估算营养。': 'Say what you ate in one sentence. AI splits it into foods and estimates each.',
  // photo
  '食物照片预览': 'Preview of the food photo',
  '拖入或选择一张食物照片': 'Drop in or choose a food photo',
  '正在估算食物和营养...': 'Estimating the food and its nutrition…',
  '上传照片': 'Upload a photo',
  '暂时无法识别这张图片。你可以换一张照片，或者改用手动输入。': 'This photo could not be read. Try another photo or enter the food by hand.',
  // barcode
  '扫码相机画面': 'Camera view for scanning',
  '扫描中…': 'Scanning…',
  '扫当前画面': 'Scan this frame',
  '打开相机扫码': 'Open camera to scan',
  '关闭相机': 'Close camera',
  '输入条码或二维码内容': 'Type a barcode or QR code',
  '输入条码，例如 737628064502': 'Type a barcode, e.g. 737628064502',
  '查询': 'Look up',
  '请输入或扫描一个条码': 'Type or scan a barcode first',
  '正在查询 {code} …': 'Looking up {code} …',
  '没有找到这个条码。你可以手动输入营养信息。': 'This barcode was not found. You can enter the nutrition by hand.',
  '查询失败，网络或接口暂时不可用': 'Lookup failed. The network or the food database is unavailable right now.',
  '当前浏览器不支持相机访问': 'This browser cannot use the camera',
  '相机已打开，把条码放进取景框': 'Camera is on. Put the barcode inside the frame.',
  '无法打开相机，请检查浏览器权限': 'The camera could not be opened. Check the browser permission.',
  '这个浏览器不支持实时扫码，可在下方手动输入条码': 'This browser cannot scan live. Type the barcode below instead.',
  '这一帧没扫到，靠近一点再试': 'Nothing found in this frame. Move closer and try again.',
  // search
  '搜索鸡胸肉、米饭、牛奶、香蕉...': 'Search chicken breast, rice, milk, banana…',
  '正在搜索食物数据库...': 'Searching the food database…',
  'USDA 数据库只收录英文。中文直接用「描述餐食」，AI 会帮你查营养：': 'The USDA database is in English only. For Chinese, use "Describe a meal" and AI looks up the nutrition:',
  '用 AI 解析「{q}」': 'Ask AI about "{q}"',
  '没有找到相关食物。试试更简单的关键词，或者手动输入。': 'No matching food. Try a simpler word, or enter it by hand.',
  // manual form
  '食物名称 *': 'Food name *',
  '食物名称': 'Food name',
  '例如：鸡胸肉、牛肉饭、蛋白粉': 'e.g. chicken breast, beef rice bowl',
  '品牌（可选）': 'Brand (optional)',
  '品牌': 'Brand',
  '可选，例如 MyProtein、星巴克': 'Optional, e.g. MyProtein, Starbucks',
  '每份量': 'Serving size',
  '单位': 'Unit',
  '热量 kcal': 'Energy kcal',
  '蛋白质 g': 'Protein g',
  '碳水 g': 'Carbs g',
  '脂肪 g': 'Fat g',
  '下一步：确认食物': 'Next: check the food',
  // describe a meal
  '例如：早餐吃了两个水煮蛋和一片全麦吐司，还喝了一杯牛奶': 'e.g. Two boiled eggs, a slice of wholemeal toast and a glass of milk for breakfast',
  '解析中…': 'Working…',
  '解析餐食': 'Work out the meal',
  '正在识别食物并查询营养数据...': 'Finding the foods and looking up their nutrition…',
  '（AI 估算）': '(AI estimate)',
  '全部添加到{meal}（{n} 项）': 'Add all {n} to {meal}',
  '没有识别出食物。试试更具体的描述，例如"两个鸡蛋和一片吐司"。': 'No food was recognised. Be more specific, e.g. "two eggs and a slice of toast".',
  '解析失败，请稍后再试，或改用其他录入方式。': 'That did not work. Try again later or add the food another way.',
  // trends and today
  '近7天热量趋势': 'Energy over the last 7 days',
  '近7天趋势': 'Last 7 days',
  '连续达标 {s} 天 · 本周 {h}/7 天': 'On target {s} days in a row · {h}/7 days this week',
  '无记录': 'Nothing logged',
  '今': 'Today',
  '记录几天后，这里会显示你的摄入趋势。': 'After a few days of logging, your trend appears here.',
  '今天的食物': "Today's food",
  '{n} 条记录': '{n} logged',
  '还没有记录': 'Nothing logged yet',
  '今天还没有记录。先添加一餐，热量和营养会在这里更新。': 'Nothing logged today. Add a meal and the totals update here.',
  '编辑 {name}': 'Edit {name}',
  '删除 {name}': 'Delete {name}',
  '删除': 'Delete',
  '取消': 'Cancel',
  // confirm / edit an entry
  '确认这餐': 'Check this food',
  '编辑记录': 'Edit entry',
  '保存前检查一下份量和营养，结果不会直接保存。': 'Check the amount and nutrition first. Nothing is saved until you confirm.',
  '修改后会更新今天的热量和营养统计。': "Changes update today's totals.",
  '返回': 'Back',
  '返回修改': 'Back',
  '份数': 'Servings',
  '热量 (kcal)': 'Energy (kcal)',
  '蛋白质 (g)': 'Protein (g)',
  '碳水 (g)': 'Carbs (g)',
  '脂肪 (g)': 'Fat (g)',
  '日期': 'Date',
  '来源：': 'Source: ',
  'USDA 数据库': 'USDA database',
  'AI 识别': 'AI estimate',
  '手动录入': 'Entered by hand',
  '保存到今天': 'Save to today',
  '保存修改': 'Save changes',
  // profile
  '设置个人信息': 'Your details',
  '欢迎使用 Calorie Snap': 'Welcome to Calorie Snap',
  '编辑个人信息': 'Edit your details',
  '花 30 秒告诉我们你的情况，热量和营养目标将为你量身计算。': 'Enter a few details and the app works out your daily energy and nutrition goals. They stay on this device.',
  '修改后目标会立即重新计算。': 'Your goals are recalculated as soon as you save.',
  '怎么称呼你（可选）': 'Your name (optional)',
  '例如：小李': 'e.g. Sam',
  '性别': 'Sex',
  '男': 'Male',
  '女': 'Female',
  '年龄': 'Age',
  '身高 (cm)': 'Height (cm)',
  '体重 (kg)': 'Weight (kg)',
  '日常活动量': 'Daily activity',
  '久坐': 'Sedentary',
  '办公室工作，很少运动': 'Desk work, little exercise',
  '轻度': 'Light',
  '每周运动 1–3 次': 'Exercise 1–3 times a week',
  '中度': 'Moderate',
  '每周运动 3–5 次': 'Exercise 3–5 times a week',
  '高度': 'High',
  '几乎每天高强度训练': 'Hard training most days',
  '减脂': 'Lose fat',
  '热量缺口约 15%': 'About 15% under',
  '保持': 'Maintain',
  '维持当前体重': 'Keep current weight',
  '增肌': 'Gain muscle',
  '热量盈余约 10%': 'About 10% over',
  'AI 服务器地址（Mac 的局域网 IP）': "AI server address (the Mac's address on your network)",
  '例如：http://172.20.10.6:5174': 'e.g. http://172.20.10.6:5174',
  '每日目标': 'Daily goal',
  '开始记录': 'Start',
  '保存': 'Save',
  '先用默认目标': 'Skip for now',
  '切换语言': 'Change language',
  '这个网页版没有连接 AI 服务，所以「拍照识别」和「描述餐食」在这里关闭；其余功能都可以用。':
    'This web page has no AI server behind it, so "Photo" and "Describe a meal" are switched off here. Everything else works.',
  // Redesign (Today, Add, Week, label)
  "已加到{meal}：{name}": "Added to {meal}: {name}",
  "已撤销": "Undone",
  "已删除": "Deleted",
  "主导航": "Main",
  "今天": "Today",
  "添加": "Add",
  "本周": "Week",
  "撤销": "Undo",
  "千卡还能吃，目标 {goal}": "kcal left of your {goal} goal",
  "千卡超过了 {goal} 的目标": "kcal over your {goal} goal",
  "今天还没有记录。从下面常吃的食物开始，或者点“添加”。": "Nothing logged yet today. Start with a usual food below, or tap Add.",
  "还有空间吃一顿正常的饭。": "There is room for a normal meal.",
  "今天差不多了，来点小吃也行。": "You are close to your goal; a snack still fits.",
  "今天吃得多一些，没关系，看一周的趋势更重要。": "A bigger day is fine. The weekly trend matters more.",
  "目标是默认值；设置目标后会按你的身体数据计算。": "This is the default goal. Set your goal to base it on your own details.",
  "今天到现在为止，占成年人参考摄入量的百分比（能量 {kcal} 千卡、脂肪 {fat} 克、饱和脂肪 {sat} 克、糖 {sugars} 克、盐 {salt} 克）。": "Today so far, as a percentage of an adult's reference intake (energy {kcal} kcal, fat {fat} g, saturates {sat} g, sugars {sugars} g, salt {salt} g).",
  "有些食物缺少数据，所以总数可能偏低。": "Some foods have missing values, so totals may be low.",
  "常吃的": "Your usual",
  "加到哪一餐": "Add to which meal",
  "记录过的食物会出现在这里，按住就能再记一份。": "Foods you log appear here. Hold one to log it again.",
  "别的食物": "Something else",
  "搜索、扫码或手动输入": "Search, scan or type it in",
  "按住半秒记一份常用份量；点一下可以先改份量。": "Hold for half a second to log your usual portion; tap to change the portion first.",
  "今天吃了什么": "Eaten today",
  "还没有记录。": "Nothing logged yet.",
  "{name}，{grams} 克，{kcal} 千卡。点一下改份量，按住或 Shift+Enter 直接记一份。": "{name}, {grams} g, {kcal} kcal. Tap to change the portion; hold or press Shift+Enter to log it.",
  "搜索": "Search",
  "条码": "Barcode",
  "手动": "By hand",
  "拍照": "Photo",
  "描述一餐": "Describe",
  "添加方式": "How to add",
  "拍照和描述一餐需要 app 自己的服务器，所以网页版关掉了；搜索、条码和手动都能用。": "Photo and Describe need the app's own server, so they are off on the web page. Search, barcode and by hand all work.",
  "例如 燕麦、香蕉、Heinz beanz": "e.g. porridge oats, banana, Heinz beanz",
  "同时查 Open Food Facts（英国包装食品）和 USDA FoodData Central。": "Searches Open Food Facts (UK packaged food) and USDA FoodData Central together.",
  "正在搜索…": "Searching…",
  "两个食物数据库现在都没有回应。稍后再试，或者用条码、手动输入。": "Neither food database is answering right now. Try again later, or use barcode or by hand.",
  "{db} 暂时没有回应，下面只是另一个数据库的结果。": "{db} is not answering, so these results come from the other database only.",
  "没有找到。试试更简单的词，或者手动输入。": "No match. Try a simpler word, or enter it by hand.",
  "Open Food Facts 里没有这个条码。可以手动输入营养信息。": "This barcode is not in Open Food Facts. You can enter the label by hand.",
  "这个浏览器不支持实时扫码，可以直接输入条码数字。": "This browser cannot scan live. Type the barcode number instead.",
  "条码数字": "Barcode number",
  "查找": "Look up",
  "用相机扫码": "Scan with camera",
  "请填写名称、克数和每 100 克的千卡。": "Enter a name, the grams and the kcal per 100 g.",
  "照着包装背面的“每 100 克”那一栏填。不知道的可以空着。": "Copy the 'per 100 g' column from the back of the pack. Leave blank what you don't know.",
  "名称": "Name",
  "吃了多少克": "Grams eaten",
  "能量 千卡": "Energy kcal",
  "脂肪 克": "Fat g",
  "饱和脂肪 克": "Saturates g",
  "碳水 克": "Carbohydrate g",
  "糖 克": "Sugars g",
  "蛋白质 克": "Protein g",
  "盐 克": "Salt g",
  "下一步：看标签": "Next: see the label",
  "估算份量：{amount}。": "Estimated portion: {amount}.",
  "拍一张或选一张照片": "Take or choose a photo",
  "AI 根据照片估算，结果是估计值，保存前可以看一下。": "The AI estimates from the photo. Check the values before you save.",
  "正在拆分…": "Splitting…",
  "用一句话说你吃了什么": "Say what you ate in one sentence",
  "拆分成食物": "Split into foods",
  "全部加上": "Add all",
  "最近 7 天": "Last 7 days",
  "记录几天以后，这里会出现你的一周。": "Log for a few days and your week appears here.",
  "有记录的 {n} 天里，{near} 天在目标的 10% 以内。偶尔多吃一天很正常。": "Of {n} logged days, {near} were within 10% of your goal. An occasional bigger day is normal.",
  "今天还没结束，所以今天的柱子短。平均值不算今天。": "Today is not over, so its bar is short. Averages leave today out.",
  "每天平均，和参考摄入量比": "Daily average against reference intake",
  "能量": "Energy",
  "饱和脂肪": "Saturates",
  "糖": "Sugars",
  "盐": "Salt",
  "这周最常吃": "Most logged this week",
  "{n} 次": "{n} times",
  "1 次": "once",
  "低": "Low",
  "中": "Medium",
  "高": "High",
  "无数据": "No data",
  "营养标签": "Nutrition label",
  "AI 估算": "AI estimate",
  "关闭": "Close",
  "份量": "Portion",
  "减少": "Less",
  "克数": "Grams",
  "增加": "More",
  "颜色按英国包装正面标签的每 100 克标准判断；百分比是成年人参考摄入量的比例。": "Colours follow the UK front-of-pack per 100 g criteria; percentages are of an adult's reference intake.",
  "AI 估算没有饱和脂肪、糖和盐的数据，所以标签不上色。": "AI estimates have no saturates, sugars or salt, so the label is not coloured.",
  "加到{meal}": "Add to {meal}",
  // your data
  "你的数据": "Your data",
  "记录只保存在这个浏览器里。存一份备份，换手机或清理浏览器以后可以恢复。": "Your log is stored only in this browser. Keep a backup so you can restore it on a new phone or after clearing the browser.",
  "{n} 条记录，{days} 天": "{n} entries over {days} days",
  "下载备份": "Download backup",
  "导出表格 (CSV)": "Export spreadsheet (CSV)",
  "从备份恢复": "Restore from backup",
  "恢复只会补上缺少的记录，不会覆盖或删除现有的记录。": "Restoring only adds missing entries. It never overwrites or deletes what is already here.",
  "这个备份来自更新的版本，请先更新应用。": "This backup comes from a newer version. Please update the app first.",
  "这不是 Calorie Snap 的备份文件。": "This is not a Calorie Snap backup file.",
  "已恢复 {n} 条记录": "Restored {n} entries",
  "备份里的记录都已经在了": "Everything in the backup is already here",
}

export function t(zh: string, vars?: Record<string, string | number>): string {
  let text = LANG === 'en' ? EN[zh] ?? zh : zh
  if (vars) {
    for (const [key, value] of Object.entries(vars)) {
      text = text.split(`{${key}}`).join(String(value))
    }
  }
  return text
}

/** Exposed for tests: every key that has an English translation. */
export const ENGLISH_KEYS: readonly string[] = Object.keys(EN)
