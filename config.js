// הגדרות האפליקציה. כל הערכים כאן ציבוריים מעצם הגדרתם (הם מגיעים לדפדפן של כל משתמש).
// לעולם לא להכניס לכאן סיסמאות, Client Secret או את מפתח ה-service_role של Supabase.
window.APP_CONFIG = {
  // GovMap: המפתח (TOKEN) שקיבלתם לדומיין erezdahari-dev.github.io
  govmapToken: '',
  antiquitiesLayer: '246737',
  // Supabase: Project Settings → API → Project URL ו-anon public key
  supabaseUrl: 'https://vppizfcjayrshsdhsqes.supabase.co',
  supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZwcGl6ZmNqYXlyc2hzZGhzcWVzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxNjIzOTEsImV4cCI6MjExMjczODM5MX0.EY5tucNWT-hysTeP8VxJd7c4wX_eNXQ6kdGTj1Ti79k',
  // להפוך ל-true רק אחרי שהוגדר Google כספק כניסה ב-Supabase
  googleLogin: true,
  // שכבות מפה היסטוריות: [{name:'שם', url:'https://…/{z}/{x}/{y}.png', attribution:'מקור'}]
  historicLayers: []
};
