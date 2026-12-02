// Monetary quantities use integer minor currency units, never floating balances.
export interface Transaction {id:string;date:string;amountMinor:number;companyId:string}
export interface EconomyState {balanceMinor:number;transactions:Transaction[]}
