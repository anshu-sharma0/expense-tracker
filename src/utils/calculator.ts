const OPERATOR_CHARS = new Set(['+', '-', '*', '/']);

export function isOperator(ch: string): boolean {
  return OPERATOR_CHARS.has(ch);
}

/**
 * Normalizes a keypad press into a valid calculator expression string.
 * Supports digits, decimal points, and +, -, *, /.
 */
export function appendCalcToken(current: string, token: string): string {
  if (token === 'C') return '0';
  if (token === 'del') {
    if (current.length <= 1) return '0';
    return current.slice(0, -1);
  }

  if (isOperator(token)) {
    const last = current.slice(-1);
    if (isOperator(last)) {
      return current.slice(0, -1) + token;
    }
    if (last === '.') {
      return current.slice(0, -1) + token;
    }
    return current + token;
  }

  if (token === '.') {
    // Only allow one dot in the current number segment
    const segments = current.split(/[+\-*/]/);
    const active = segments[segments.length - 1] ?? '';
    if (active.includes('.')) return current;
    if (active.length === 0) return current + '0.';
    return current + '.';
  }

  // Digit 0-9
  if (current === '0') return token;
  const segments = current.split(/[+\-*/]/);
  const active = segments[segments.length - 1] ?? '';
  if (active === '0') {
    return current.slice(0, -1) + token;
  }
  if (active.includes('.') && active.split('.')[1].length >= 2) {
    return current;
  }
  if (current.length >= 24) return current;
  return current + token;
}

/**
 * Safely evaluates a basic arithmetic expression (+, -, *, /) using
 * standard operator precedence (shunting-yard style, zero eval()).
 * Returns null if the expression is empty, invalid, or divides by zero.
 */
export function evaluateExpression(raw: string): number | null {
  const cleaned = raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\s+/g, '')
    .replace(/[+\-*/.]+$/, '');

  if (!cleaned) return null;

  // Tokenize numbers and operators
  const tokens: Array<number | string> = [];
  let i = 0;
  while (i < cleaned.length) {
    const ch = cleaned[i];
    if (isOperator(ch)) {
      // Handle leading unary minus on a number
      if (ch === '-' && (tokens.length === 0 || typeof tokens[tokens.length - 1] === 'string')) {
        let numStr = '-';
        i += 1;
        while (i < cleaned.length && /[0-9.]/.test(cleaned[i])) {
          numStr += cleaned[i];
          i += 1;
        }
        const n = Number(numStr);
        if (!Number.isFinite(n)) return null;
        tokens.push(n);
        continue;
      }
      tokens.push(ch);
      i += 1;
    } else if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < cleaned.length && /[0-9.]/.test(cleaned[i])) {
        numStr += cleaned[i];
        i += 1;
      }
      const n = Number(numStr);
      if (!Number.isFinite(n)) return null;
      tokens.push(n);
    } else {
      return null;
    }
  }

  if (tokens.length === 0 || typeof tokens[0] !== 'number') return null;

  // Pass 1: resolve * and /
  const additive: Array<number | string> = [tokens[0]];
  for (let idx = 1; idx < tokens.length; idx += 2) {
    const op = tokens[idx];
    const rhs = tokens[idx + 1];
    if (typeof op !== 'string' || typeof rhs !== 'number') return null;

    if (op === '*' || op === '/') {
      const lhs = additive.pop();
      if (typeof lhs !== 'number') return null;
      if (op === '/' && rhs === 0) return null;
      additive.push(op === '*' ? lhs * rhs : lhs / rhs);
    } else {
      additive.push(op, rhs);
    }
  }

  // Pass 2: resolve + and -
  let result = additive[0];
  if (typeof result !== 'number') return null;
  for (let idx = 1; idx < additive.length; idx += 2) {
    const op = additive[idx];
    const rhs = additive[idx + 1];
    if (typeof op !== 'string' || typeof rhs !== 'number') return null;
    result = op === '+' ? result + rhs : result - rhs;
  }

  if (!Number.isFinite(result)) return null;
  return Math.round(result * 100) / 100;
}

export function hasPendingOperator(expression: string): boolean {
  return /[+\-*/]/.test(expression.slice(1));
}

export function formatExpressionDisplay(expression: string): string {
  return expression.replace(/\*/g, ' × ').replace(/\//g, ' ÷ ').replace(/\+/g, ' + ').replace(/(?<=.)-/g, ' − ');
}
