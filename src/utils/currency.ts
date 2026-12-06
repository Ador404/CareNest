export function formatBDT(amount: number, decimals = 0): string {
  return `BDT ${amount.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}
