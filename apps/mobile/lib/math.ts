export function evaluateMath(expr: string): number | null {
  const s = expr.replace(/\s/g, '')
  if (!s) return null
  const tokens = s.match(/(\d+\.?\d*|\.\d+|[+\-*/])/g)
  if (!tokens) return null
  let result = parseFloat(tokens[0])
  if (isNaN(result)) return null
  for (let i = 1; i < tokens.length - 1; i += 2) {
    const op = tokens[i]
    const rhs = parseFloat(tokens[i + 1])
    if (isNaN(rhs)) return null
    if (op === '+') result += rhs
    else if (op === '-') result -= rhs
    else if (op === '*') result *= rhs
    else if (op === '/') { if (rhs === 0) return null; result /= rhs }
    else return null
  }
  return isFinite(result) ? result : null
}
