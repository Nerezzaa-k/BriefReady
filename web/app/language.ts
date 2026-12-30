export function language(text:string){
 if(/[\u0900-\u0963]{2,}/u.test(text))return 'Hindi'
 if(/\b(chahiye|chaahiye|chahie|chaiye|nahi+n?|nahin|nhi|shayad|humko|mujhe|hame|humein|denge|bhejenge|ke liye|karna hai|hai|hain|bana do|agle hafte|mat lagana)\b/i.test(text))return 'Hinglish'
 return 'English'
}
export const languageSamples=[
 {name:'Northside Clinic',label:'Hindi',text:'मेरे क्लिनिक के लिए ५ पेज की वेबसाइट चाहिए। संपर्क फॉर्म जोड़ना है, लेकिन लाइव चैट नहीं चाहिए। फोटो और कॉपी हम देंगे। बजट ४५,००० रुपये है। १२ मार्च २०२७ तक लॉन्च करना है।'},
 {name:'Maple Bakery',label:'Hinglish',text:'Mujhe bakery ke liye 5 pages ki website chahiye. Contact form aur booking chahiye, lekin online payment nahi chahiye. Photos aur copy hum denge. Budget ₹35,000 hai. Agle hafte launch karna hai.'}
]

