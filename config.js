// הגדרות האפליקציה. כל הערכים כאן ציבוריים מעצם הגדרתם (הם מגיעים לדפדפן של כל משתמש).
// לעולם לא להכניס לכאן סיסמאות, Client Secret או את מפתח ה-service_role של Supabase.
window.APP_CONFIG = {
  // GovMap: מפתח (TOKEN) ציבורי שאושר לדומיינים ildetect.app ו-erezdahari-dev.github.io בלבד
  govmapToken: '46ee9f3c-c081-4091-8286-56bd9c1e5fdc',
  antiquitiesLayer: '246737',
  // Supabase: Project Settings → API → Project URL ו-anon public key
  supabaseUrl: 'https://vppizfcjayrshsdhsqes.supabase.co',
  supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZwcGl6ZmNqYXlyc2hzZGhzcWVzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxNjIzOTEsImV4cCI6MjExMjczODM5MX0.EY5tucNWT-hysTeP8VxJd7c4wX_eNXQ6kdGTj1Ti79k',
  // להפוך ל-true רק אחרי שהוגדר Google כספק כניסה ב-Supabase
  googleLogin: true,
  // כתובת ליצירת קשר שמופיעה בתקנון ובמדיניות הפרטיות
  contactEmail: 'erez.dahari@gmail.com',
  // שירות איתור אבדות (find.html): מספר הוואטסאפ לפניות והשם שמופיע בעמוד. בלי מספר, העמוד מציג "ייפתח בקרוב".
  rescueWhatsApp: '',
  rescueName: 'ILDetect',
  // זיהוי ממצאים בבינה מלאכותית (דורש מפתח בשרת). כבוי כברירת מחדל.
  aiIdentify: false,
  // שכבות מפה היסטוריות: [{name:'שם', url:'https://…/{z}/{x}/{y}.png', attribution:'מקור'}]
  historicLayers: [{name:'מפות סקר ארץ ישראל 1:20,000 (שנות ה־40)', url:'https://palopenmaps.org/tiles/pal20k-1940s/{z}/{x}/{y}@2x.jpg', maxZoom:16, attribution:'Survey of Palestine 1940s · Palestine Open Maps'}]
};
