export const assets = {
  FIXED_DEPOSITS:'Fixed deposits', MUTUAL_FUNDS:'Mutual funds', STOCKS:'Stocks', GOLD:'Gold',
  REAL_ESTATE:'Real estate', OTHER_ASSETS:'Other assets',
}
export const liabilities = {
  PERSONAL_LOAN:'Personal loan', EDUCATION_LOAN:'Education loan', CREDIT_CARD_DEBT:'Credit card debt',
  HOME_LOAN:'Home loan', OTHER_LIABILITIES:'Other liabilities',
}
export const labels: Record<string,string> = { ...assets, ...liabilities, BANK:'Bank savings', CASH:'Cash' }
export type Book = 'assets' | 'liabilities'
export type Item = { id:string; name:string; category:string; amount:string; version:number; archived:boolean }
export type Panel = { book:Book; action:'Add'|'Edit'|'Archive'|'Update value'|'History'; item?:Item }
export type Point = { day:string; netWorth:string; totalAssets:string; totalLiabilities:string }
export type Summary = {
  currency:string; current:Point; previous:Point|null; growth:string|null; growthPercent:string|null
  accounts:Item[]
  allocation:Record<Book|'investments',{category:string;amount:string;percent:string}[]>
}
