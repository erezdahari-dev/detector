// הגדרות האפליקציה. כל הערכים כאן ציבוריים מעצם הגדרתם (הם מגיעים לדפדפן של כל משתמש).
// לעולם לא להכניס לכאן סיסמאות, Client Secret או את מפתח ה-service_role של Supabase.
window.APP_CONFIG = {
  // GovMap: המפתח (TOKEN) שקיבלתם לדומיין erezdahari-dev.github.io
  govmapToken: '',
  antiquitiesLayer: '246737',
  // Supabase: Project Settings → API → Project URL ו-anon public key
  supabaseUrl: 'https://vppizfcjayrshsdhsqes.supabase.co',
  supabaseAnonKey: '',
  // להפוך ל-true רק אחרי שהוגדר Google כספק כניסה ב-Supabase
  googleLogin: false
};
