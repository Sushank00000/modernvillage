// Offline fallback used only when no AI key is configured on the server.
// Deterministic keyword rules: they never call a model.

const CATEGORY_PRECAUTIONS = {
  electrical: [
    'Keep at least 10 metres away from any fallen or hanging wire, and keep children and animals away.',
    'Do not touch the wire, pole, or any metal object touching it.',
    'Warn passers-by and, if it is safe, place a stone or cone to mark the danger zone.',
    'If someone has been shocked, do not touch them while they are in contact with the wire. Call 112.',
    'Inform the electricity supply company (MESCOM for Udupi district) and the Panchayat JE.',
  ],
  roads: [
    'Mark the damaged area with cones, stones, or branches so vehicles and pedestrians can see it.',
    'Two-wheeler riders should slow down and avoid the spot, especially at night.',
    'Keep children away from the open pit or broken edge.',
  ],
  water: [
    'Do not drink the water from the affected supply until it has been boiled or tested.',
    'Keep the water source covered and keep children away from open drains.',
    'Report any colour, smell, or illness among residents to the Panchayat health worker at once.',
  ],
  sanitation: [
    'Keep children and pets away from waste and standing dirty water.',
    'Wear gloves and footwear when handling waste; wash hands with soap afterwards.',
    'Do not burn plastic waste near homes or water sources.',
  ],
  public_property: [
    'Keep people away from damaged structures, broken glass, or unstable parts.',
    'Do not climb on damaged shelters, benches, or boards.',
  ],
  other: [
    'Keep people and animals away from the affected area until officials inspect it.',
  ],
};

const CRITICAL_WORDS = ['spark', 'fire', 'burn', 'smoke', 'live wire', 'electrocut', 'shock', 'collapse', 'flood', 'gas leak', 'drown', 'injur', 'bleeding', 'snake', 'sinkhole'];
const HIGH_WORDS = ['accident', 'crash', 'collision', 'overturn', 'broken wire', 'hanging wire', 'wire down', 'pole', 'transformer', 'open manhole', 'manhole', 'contaminat', 'no water', 'sewage', 'overflow', 'blocked drain', 'pothole', 'crack', 'leak', 'power cut'];
const LOW_WORDS = ['minor', 'small', 'faded', 'paint', 'cosmetic', 'slightly'];

export function analyzeLocal({ category = 'other', title = '', description = '' } = {}) {
  const text = `${title} ${description}`.toLowerCase();
  let priority = 'medium';
  let reason = 'No immediate danger was detected from the description; routine attention is needed.';
  if (CRITICAL_WORDS.some(w => text.includes(w))) {
    priority = 'critical';
    reason = 'The description mentions a possible immediate danger to people.';
  } else if (HIGH_WORDS.some(w => text.includes(w))) {
    priority = 'high';
    reason = 'The issue can cause harm or disruption to many residents if not fixed soon.';
  } else if (LOW_WORDS.some(w => text.includes(w))) {
    priority = 'low';
    reason = 'The description suggests a minor, non-urgent issue.';
  }
  const words = description.split(/\s+/).filter(Boolean).length;
  return {
    priority,
    priority_reason: reason,
    precautions: (CATEGORY_PRECAUTIONS[category] || CATEGORY_PRECAUTIONS.other).slice(0, 5),
    confirmed_category: category,
    safe_message: priority === 'critical'
      ? 'Your report is marked urgent. Keep people away from the area and do not wait for the official visit to stay safe.'
      : 'Thank you for reporting. Your Gram Panchayat will review it and update the status.',
    trust_adjustment: words < 4 ? -10 : words > 25 ? 5 : 0,
  };
}

const CHAT_TOPICS = [
  {
    match: /wire|electric|current|shock|ತಂತಿ|ವಿದ್ಯುತ್|बिजली|तार/i,
    reply: 'If an electric wire is broken or hanging:\n1. Keep at least 10 metres away and keep people and animals away.\n2. Do not touch the wire or anything touching it.\n3. If someone is in contact with the wire, do not touch them. Call 112.\n4. Report it on ModernVillage (Report a Problem, category Electrical) and inform the electricity supply company and your Panchayat JE.',
  },
  {
    match: /water|pani|drink|pipe|ನೀರು|पानी|जल/i,
    reply: 'For a water supply or drainage problem:\n1. Boil water before drinking until the supply is confirmed safe.\n2. Keep drinking water covered and stored in clean containers.\n3. Report it on ModernVillage with category Water Supply & Drainage, including the exact location.',
  },
  {
    match: /road|pothole|bridge|ರಸ್ತೆ|सड़क/i,
    reply: 'For a road problem:\n1. Mark the damaged spot with cones or stones to warn drivers.\n2. Report it with category Roads & Infrastructure and a clear landmark.',
  },
  {
    match: /scheme|housing|house|loan|yojana|subsid|ಯೋಜನೆ|योजना|आवास/i,
    reply: 'Government schemes are on the Schemes page, where you can search and open the official application link. For housing, check PM Awas Yojana (Gramin). Confirm current rules on the official website before applying.',
  },
];

export function chatLocal(question) {
  const topic = CHAT_TOPICS.find(t => t.match.test(question));
  return topic
    ? topic.reply
    : 'The AI assistant is offline right now, so I can only give basic answers. Ask about electric wires, water, roads or schemes, or use Report a Problem to file an issue.';
}
