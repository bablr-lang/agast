/* global btoa */

import {
  _validNodes,
  _validEmpties,
  _validDocuments,
  _validReferences,
  _validBindings,
  _validMuxes,
  _validGaps,
  _validShifts,
  _validBinaryLiterals,
  _validLiterals,
  _validDoctypes,
  _validNulls,
  _validHashes,
  _validSums,
  _validOpenNodes,
  isValidTag,
} from './_valid.js';
import {
  hasOwn,
  isArray,
  isSymbol,
  isString,
  freezeRecord,
  isObject,
  isDeepRecord,
  arrayValues,
  arrayJoin,
  arrayMap,
  isFrozen,
  isFunction,
  isPlainObject,
} from './object.js';

import {
  DoctypeTag,
  OpenTag,
  CloseTag,
  ReferenceTag,
  ShiftTag,
  GapTag,
  NullTag,
  LiteralTag,
  AttributeTag,
  BindingTag,
  Document,
  Property,
  NullNode,
  GapNode,
  TreeNode,
  MuxTag,
  HashTag,
  BinaryTag,
  SumsTag,
  EmptyTag,
  BindingsNode,
  Object as Object_,
  Function,
} from './symbols.js';

export { isValidTag };

let { isInteger, isFinite } = Number;
let { freeze, entries } = Object;
let isNumber = (val) => typeof val === 'number';

let compareNames = (a, b) => (a > b ? 1 : b > a ? -1 : 0);

export const printArray = (arr, options = {}) => {
  let pclSp = options.porcelain ? '' : ' ';
  return `[${[...arrayValues(arr)].map((v) => printExpression(v)).join(`,${pclSp}`)}]`;
};

export const printObject = (obj, options = {}) => {
  let pclSp = options.porcelain ? '' : ' ';
  let entries_ = entries(obj);
  return entries_.length
    ? `{${pclSp}${entries_
        .sort(({ 0: k0 }, { 0: k1 }) => compareNames(k0, k1))
        .map(({ 0: k, 1: v }) => `${k}:${pclSp}${printExpression(v)}`)
        .join(`,${pclSp}`)}${pclSp}}`
    : '{}';
};

export const printExpression = (expr, options = {}) => {
  if (isString(expr)) {
    return printString(expr, options);
  } else if (typeof expr === 'symbol') {
    return printString(expr.description, options);
  } else if (expr == null || typeof expr === 'boolean') {
    return String(expr);
  } else if (isNumber(expr)) {
    if (!isFinite(expr)) {
      if (isNaN(expr)) return 'NaN';
      return expr === -Infinity ? '-Infinity' : '+Infinity';
    } else if (isInteger(expr)) {
      return String(expr);
    } else {
      throw new Error();
    }
  } else if (isArray(expr)) {
    return printArray(expr, options);
  } else if (isObject(expr)) {
    return printObject(expr, options);
  } else {
    throw new Error();
  }
};

export const printAttributes = (attributes, options = {}) => {
  if (!isObject(attributes)) throw new Error();
  const printed = attributes && printObject(attributes, options);
  return !printed || printed === '{}' ? '' : printed;
};

export const printIdentifierPath = (path, options = {}) => {
  return [...arrayValues(path)]
    .map((segment) => {
      let { name, type } = segment;
      if (name) {
        return printIdentifier(name);
      }
      if (type) {
        if (type !== '..') throw new Error();
        return type;
      } else {
        throw new Error();
      }
    })
    .join('.');
};

let escapeReplacer = (esc) => {
  if (esc === '\r') {
    return '\\r';
  } else if (esc === '\n') {
    return '\\n';
  } else if (esc === '\t') {
    return '\\t';
  } else if (esc === '\0') {
    return '\\0';
  } else if (esc < ' ') {
    return `\\u${esc.charCodeAt(0).toString(16).padStart(4, '0')}`;
  } else {
    return `\\${esc}`;
  }
};

export const printIdentifier = (id, options = {}) => {
  return /^[a-zA-Z\u{80}-\u{10ffff}][a-zA-Z\u{80}-\u{10ffff}0-9_-]*$/u.test(id)
    ? id
    : printQuotedIdentifier(id);
};

export const printQuotedIdentifier = (id, options = {}) => {
  return `\`${id
    .replace(/[`\\]/g, '\\`')
    .replace(/[\x00-\x20\x7f]/g, (value) => `\\u00${value.toString(16).padStart(2, '0')}`)}\``;
};

export const printSingleString = (str, options = {}) => {
  return `'${str.replace(/['\\\0\r\n\t\u0000-\u001A]/g, escapeReplacer)}'`;
};

export const printDoubleString = (str, options = {}) => {
  return `"${str.replace(/["\\\0\r\n\t\u0000-\u001A]/g, escapeReplacer)}"`;
};

export const printString = (str, options = {}) => {
  return str === "'" ? printDoubleString(str) : printSingleString(str);
};

export const printGap = (tag, options = {}) => {
  let { isComponent } = tag;
  return isComponent ? '<(//)>' : `<//>`;
};

export const printShift = (tag, options = {}) => {
  return tag.trivia ? '^#^' : `^^^`;
};

export const printHash = (hash, options = {}) => {
  let { value } = hash;
  if (!value) throw new Error();

  return `##${value}##`;
};

export const printSums = (sums, options = {}) => {
  if (isArray(sums[0]) && !isFrozen(sums[0])) throw new Error();
  if (!Number.isFinite(sums[1])) throw new Error();
  if (!Number.isFinite(sums[2])) throw new Error();
  if (!Number.isFinite(sums[3])) throw new Error();
  if (sums.length !== 6) throw new Error();

  return `#${printArray(sums, options)}#`;
};

export const printReference = (ref, options = {}) => {
  let { type, name, flags } = ref;

  if (type && type !== '#' && name) throw new Error();
  if (type && !['_', '__', '.', '#'].includes(type)) throw new Error();

  return `${type || ''}${
    name
      ? name.length === 1 && name >= 'a' && name <= 'z'
        ? printQuotedIdentifier(name)
        : printIdentifier(name)
      : ''
  }${printReferenceFlags(flags)}:`;
};

export const printReferenceSumsKey = (ref) => {
  return (ref.type ? ref.type : '') + (ref.name ? printQuotedIdentifier(ref.name) : '');
};

export const printBinding = (binding, options = {}) => {
  let { type, name } = binding;
  if (type) {
    if (type !== '..') throw new Error();
    return `:${type}:`;
  } else if (name) {
    return `:${printIdentifier(name.description)}:`;
  } else {
    throw new Error();
  }
};

export const printBindingTag = (tag, options = {}) => {
  return printBinding(tag.value);
};

export const printBase64 = (arrayBuffer) => {
  return `b${btoa(arrayBuffer)}`;
};

export const printBinaryLiteral = (tag, options = {}) => {
  if (tag?.type !== BinaryTag) throw new Error();

  return printBase64(tag.value);
};

export const printEmpty = (tag) => {
  return '';
};

export const printNull = (tag, options = {}) => {
  return 'null ';
};

export const printName = (type, options = {}) => {
  return typeof type === 'string'
    ? type
    : typeof type === 'symbol'
    ? printIdentifier(type.description)
    : String(type);
};

export const printType = (type, options = {}) => {
  return type == null ? '' : typeof type === 'symbol' ? type.description : String(type);
};

export const printDoctype = (tag, options = {}) => {
  let { doctype, version, attributes } = tag;

  attributes =
    attributes && Object.values(attributes).length ? ` ${printAttributes(attributes)}` : '';

  return `<!${version}:${doctype}${attributes}>`;
};

export const printLiteral = (literal, options = {}) => {
  let pclSp = options.porcelain ? '' : ' ';
  let { value, cookedValue } = literal;

  if (cookedValue) {
    let cookedPart = cookedValue ? `@${printString(cookedValue)}${pclSp}` : '';
    return `${cookedPart}@@${printString(value)}`;
  } else {
    return printString(value);
  }
};

export const printLiteralTag = (tag, options = {}) => {
  return printLiteral(tag.value);
};

export const printReferenceFlags = (flags = defaultFlags, options = {}) => {
  let array = flags.array ? `[]` : '';
  let star = flags.intrinsic ? '*' : '';
  let dollar = flags.hasGap ? '$' : '';

  return `${array}${star}${dollar}`;
};

export const printNodeType = (type, options = {}) => {
  if (![Symbol.for('_'), Symbol.for('__')].includes(type)) throw new Error();

  return type.description;
};

export const printOpen = (tag, options = {}) => {
  let { porcelain } = options;
  let porcelainOptions = porcelain ? { porcelain } : {};
  let pclSp = porcelain ? '' : ' ';

  if (!('isArray' in tag)) throw new Error();

  let {
    isToken,
    isObject,
    isArray,
    isComponent,
    isShift,
    type,
    name,
    literalValue,
    attributes,
    isSelfClosing,
  } = tag;

  if (isString(literalValue)) throw new Error();
  if ((isToken || type === Symbol.for('_')) && (isObject || isArray)) throw new Error();

  if (literalValue && !isSelfClosing) throw new Error();
  let selfClosingFrag = isSelfClosing ? `${pclSp}/` : '';
  let literalFrag = literalValue ? `${pclSp}${printTag(literalValue)}` : '';

  if (isObject && isArray) throw new Error();
  if (isToken && (isObject || isArray)) throw new Error();
  if (isShift && (isToken || isObject || isArray)) throw new Error();

  let star = isToken ? '*' : '';
  let paren = isComponent ? '(' : '';
  let curlyBrace = isObject ? '{' : '';
  let brace = isArray ? '[' : '';
  let shift = isShift ? '^' : '';
  let printedAttributes = printAttributes(attributes, porcelainOptions);
  let attributesFrag = printedAttributes ? `${pclSp}${printedAttributes}` : '';
  let typeFrag = type ? printNodeType(type) : '';
  let nameFrag = name ? printType(name) : '';
  let flagsCloseFrag = (isObject ? '}' : isArray ? ']' : '') + (isComponent ? ')' : '');

  return `<${star}${paren}${curlyBrace}${brace}${shift}${typeFrag}${nameFrag}${flagsCloseFrag}${literalFrag}${attributesFrag}${selfClosingFrag}>`;
};

export const printSelfClosingNode = (tag, options = {}) => {
  return printTag(freezeRecord({ ...tag, selfClosing: true }), options);
};

export const printMux = (tag, options = {}) => {
  let { processPath, stream } = tag;

  return `<${arrayJoin(processPath, '.')}-${stream}>`;
};

export const printCloseNode = (tag, options = {}) => {
  return `</>`;
};

export const printAttributeDefinition = (tag, options = {}) => {
  if (!tag.path?.length) throw new Error();
  let pclSp = options.porcelain ? '' : ' ';
  let { path, value } = tag;

  return `{${pclSp}${printIdentifierPath(
    arrayMap(path, (name) => freeze({ type: null, name })),
  )}:${pclSp}${printExpression(value, options)}${pclSp}}`;
};

const printers = {
  [EmptyTag]: printEmpty,
  [NullTag]: printNull,
  [GapTag]: printGap,
  [BindingTag]: printBinding,
  [ShiftTag]: printShift,
  [LiteralTag]: printLiteral,
  [BinaryTag]: printBinaryLiteral,
  [DoctypeTag]: printDoctype,
  [ReferenceTag]: printReference,
  [OpenTag]: printOpen,
  [CloseTag]: printCloseNode,
  [HashTag]: printHash,
  [SumsTag]: printSums,
  [MuxTag]: printMux,
  [AttributeTag]: printAttributeDefinition,
};

export const printTag = (tag, options = {}) => {
  if (tag == null) return tag;
  if (!isObject(tag)) throw new Error();

  return printers[tag.type](tag.value, options);
};

let buildParser = (str) => {
  return isObject(str) ? str : { idx: 0, str };
};

let inRange = (value, lower, upper) => value >= lower && value <= upper;

let match = (p, literal) => {
  let idx = 0;
  let endIdx = literal.length;
  let { idx: pIdx, str } = p;

  while (idx < endIdx) {
    if (str[pIdx + idx] !== literal[idx]) return null;
    idx++;
  }
  return literal;
};

let canStartIdentifier = (chr) => {
  let code = chr.charCodeAt(0);
  return (
    (code >= 97 && code <= 122) ||
    (code >= 65 && code <= 90) ||
    code === 96 ||
    (code >= 0x80 && code <= 0x10ffff)
  );
};

let canContinueIdentifier = (chr) => {
  if (canStartIdentifier(chr)) return true;
  let code = chr.charCodeAt(0);

  return code === 45 || code === 95 || (code >= 48 && code <= 57);
};

export const __parseTagType = (p) => {
  let { str, idx } = p;
  if (!isString(str)) throw new Error();
  if (!str.length) throw new Error();

  if (str[idx] >= 'a' && str[idx] <= 'z' && `"'`.includes(str[idx + 1])) {
    let tag = str[idx];
    if (tag !== 'b') throw new Error();
    return BinaryTag;
  }

  switch (str[idx]) {
    case ' ':
    case '\t':
    case '\r':
    case '\n':
      idx++;
      break;
    case 'n':
      return str[idx + 1] === 'u' &&
        str[idx + 2] === 'l' &&
        str[idx + 3] === 'l' &&
        (' \r\n'.includes(str[idx + 4]) || idx + 4 === str.length)
        ? NullTag
        : ReferenceTag;
    case '<':
      return str[idx + 1] === '!'
        ? DoctypeTag
        : str[idx + 1] === '/'
        ? str[idx + 2] === '/'
          ? GapTag
          : CloseTag
        : inRange(str[idx + 1], '0', '9')
        ? MuxTag
        : OpenTag;
    case '^':
      if (str[idx + 1] === '^' && str[idx + 2] === '^') {
        return ShiftTag;
      } else {
        throw new Error();
      }
    case ':':
      return BindingTag;
    case '#':
      // prettier-ignore
      switch(str[idx + 1]) {
        case '<': return OpenTag;
        case '#': return HashTag;
        case '[': return SumsTag;
        default: return ReferenceTag;
      }
    case '.':
    case '_':
      return ReferenceTag;
    case '"':
    case "'":
    case '@':
      return LiteralTag;
    case '{':
      return AttributeTag;
    default:
      if (canStartIdentifier(str[idx]) || '.#_'.includes(str[idx])) {
        return ReferenceTag;
      } else {
        throw new Error();
      }
  }
};

export const parseTagType = (input) => {
  if (isFunction(input)) return Function;
  if (isPlainObject(input)) return Object_;
  if (isArray(input)) return parseTag(input).type;
  if (input == null) return null;
  if (input === '') return EmptyTag;
  if (isObject(input) && input.type) return input.type;
  let p = buildTagParser(input);
  return __parseTagType(p);
};

// this should be an option to parseTagType
export const parseStreamTagType = (input) => {
  if (isObject(input) && input.type) return input.type;
  let p = buildTagParser(input);
  let { str, idx } = p;
  if (str == null) return null;
  if (!isString(str)) throw new Error();
  if (!str.length) throw new Error();

  if (str[idx] === '<') {
    if (str[idx + 1] === '-') {
      if (str[idx + 2] === '-') {
        return parseTagType(input);
      } else {
        return MuxTag;
      }
      throw new Error('reserved syntax');
    } else {
      return parseTagType(input);
    }
  } else {
    return parseTagType(input);
  }
};

export const parseObject = (input) => {
  let p = buildParser(input);
  let { str } = p;
  if (!str.length) throw new Error();
  let obj = {};
  let chr = str[p.idx];

  if (chr !== '{') throw new Error();
  chr = str[++p.idx];

  while (chr === ' ') {
    chr = str[++p.idx];
  }

  let sep = true;
  let lastKey = null;
  while (sep && chr !== '}') {
    let key = `'"`.includes(chr) ? parseString(p) : parseIdentifier(p);
    chr = str[p.idx];

    while (chr === ' ') chr = str[++p.idx];

    if (chr !== ':') throw new Error();
    chr = str[++p.idx];

    while (chr === ' ') chr = str[++p.idx];

    let value = parseExpression(p);
    chr = str[p.idx];

    if (lastKey !== null && !(key >= lastKey)) throw new Error('object keys not alphabetized');

    obj[key] = value;

    while (chr === ' ') chr = str[++p.idx];

    sep = chr === ',' ? chr : null;
    if (sep) {
      chr = str[++p.idx];
    }

    while (chr === ' ') chr = str[++p.idx];

    lastKey = key;
  }

  if (chr !== '}') throw new Error();
  chr = str[++p.idx];

  return freezeRecord(obj);
};

export const parseMapping = (input) => {
  let p = buildParser(input);
  let { str } = p;
  if (!str.length) throw new Error();
  let obj = {};
  let chr = str[p.idx];

  if (chr !== '{') throw new Error();
  chr = str[++p.idx];

  while (chr === ' ') {
    chr = str[++p.idx];
  }

  let sep = true;
  while (sep && chr !== '}') {
    let name = `'"`.includes(chr) ? parseString(p) : parseIdentifier(p);
    chr = str[p.idx];

    while (chr === ' ') chr = str[++p.idx];

    if (chr === 'a' && str[p.idx + 1] === 's') {
      chr = str[++p.idx];
      chr = str[++p.idx];
      while (chr === ' ') chr = str[++p.idx];

      let localName = parseString(p);
      chr = str[p.idx];

      obj[name] = localName;
    } else {
      obj[name] = name;
    }

    while (chr === ' ') chr = str[++p.idx];

    sep = chr === ',' ? chr : null;
    if (sep) {
      chr = str[++p.idx];
    }

    while (chr === ' ') chr = str[++p.idx];
  }

  if (chr !== '}') throw new Error();
  chr = str[++p.idx];

  return freezeRecord(obj);
};

export const parseArray = (input) => {
  let p = buildParser(input);
  let { str } = p;
  let arr = [];
  let chr = str[p.idx];

  if (chr !== '[') throw new Error();
  chr = str[++p.idx];

  while (chr === ' ') {
    chr = str[++p.idx];
  }

  let first = true;
  while (first || chr === ',') {
    if (!first && chr === ',') {
      chr = str[++p.idx];
      while (chr === ' ') {
        chr = str[++p.idx];
      }
    }

    if (chr === ']') break;

    let value = parseExpression(p);
    chr = str[p.idx];

    arr.push(value);

    while (chr === ' ') {
      chr = str[++p.idx];
    }
    first = false;
  }

  if (chr !== ']') throw new Error();
  chr = str[++p.idx];

  return freezeRecord(arr);
};

export const parseString = (input) => {
  let p = buildParser(input);
  let { str } = p;
  let chr = str[p.idx];
  let q = chr;
  let result = [];

  if (!`'"`.includes(q)) throw new Error();
  chr = str[++p.idx];

  while (chr && chr !== q) {
    if (chr === '\\') {
      result.push(parseEscape(p));
      chr = str[p.idx];
    } else if (chr === '\r' || chr === '\n') {
      throw new Error();
    } else {
      result.push(chr);
      chr = str[++p.idx];
    }
  }

  if (chr === q) {
    chr = str[++p.idx];
  } else {
    throw new Error();
  }

  return result.join('');
};

export const parseDigits = (input) => {
  let p = buildParser(input);
  let { str } = p;
  let chr = str[p.idx];
  let digits = [];

  while (chr >= '0' && chr <= '9') {
    digits.push(chr);
    chr = str[++p.idx];
  }

  return parseInt(digits.join(''), 10);
};

export const parseUnsignedInteger = (input) => {
  let p = buildParser(input);
  let { str } = p;
  let chr = str[p.idx];
  let digits = [];

  if (chr === '0') {
    chr = str[++p.idx];
    return 0;
  }

  while (chr >= '0' && chr <= '9') {
    digits.push(chr);
    chr = str[++p.idx];
  }

  return parseInt(digits.join(''), 10);
};

export const parseInteger = (input) => {
  let p = buildParser(input);
  let { str } = p;
  let chr = str[p.idx];
  let negative = false;

  if (chr === '-') {
    negative = true;
    chr = str[++p.idx];
  }

  return parseUnsignedInteger(p) * (negative ? -1 : 1);
};

export const parseNumber = (input) => {
  let p = buildParser(input);
  let { str } = p;
  let chr = str[p.idx];
  let startIdx = p.idx;

  if (chr === '-') {
    chr = str[++p.idx];
  }

  if (chr == '0') {
    chr = str[++p.idx];
  } else {
    parseDigits(p);
    chr = str[p.idx];
  }

  if (chr === '.') {
    chr = str[++p.idx];
    parseDigits(p);
    chr = str[p.idx];
  }

  if (chr === 'e' || chr === 'E') {
    chr = str[++p.idx];

    if (chr === '+' || chr === '-') {
      chr = str[++p.idx];
    }

    parseDigits(p);
  }

  let endIdx = p.idx;

  return parseFloat([...str.slice(startIdx, endIdx)].join(''));
};

export const parseEscape = (input) => {
  let p = buildParser(input);
  let { str } = p;
  let chr = str[p.idx];

  if (chr !== '\\') throw new Error();
  chr = str[++p.idx];

  switch (chr) {
    case 'u': {
      chr = str[++p.idx];

      let digits = [];
      let q = chr === '{' ? chr : null;
      if (q) {
        chr = str[++p.idx];
      }

      let i = 0;
      while (q ? chr !== '}' : i < 4) {
        if (
          !((chr >= '0' && chr <= '9') || (chr >= 'a' && chr <= 'z') || (chr >= 'A' && chr <= 'Z'))
        )
          throw new Error();

        digits.push(chr);
        chr = str[++p.idx];
        i++;
      }

      if (q) {
        if (chr !== '}') throw new Error();
        chr = str[++p.idx];
      }
      return String.fromCodePoint(parseInt(digits.join(''), 16));
    }
    case 'r':
      chr = str[++p.idx];
      return '\r';
    case 'n':
      chr = str[++p.idx];
      return '\n';
    case 't':
      chr = str[++p.idx];
      return '\t';
    case '\\':
    case '"':
    case "'":
    case '`':
      ++p.idx;
      return chr;
  }
};

export const parseExpression = (input) => {
  let p = buildParser(input);
  let { str } = p;
  let chr = str[p.idx];

  switch (chr) {
    case '{':
      return parseObject(p);
    case '[':
      return parseArray(p);
    case '"':
    case "'":
      return parseString(p);
    case 'n':
      if (match(p, 'null')) {
        p.idx += 4;
        return null;
      } else {
        throw new Error();
      }
    case 't':
      if (match(p, 'true')) {
        p.idx += 4;
        return true;
      } else {
        throw new Error();
      }
    case 'f':
      if (match(p, 'false')) {
        p.idx += 5;
        return false;
      } else {
        throw new Error();
      }
    case 'u':
      if (match(p, 'undefined')) {
        p.idx += 9;
        return undefined;
      } else {
        throw new Error();
      }
    case 'N':
      if (match(p, 'NaN')) {
        p.idx += 3;
        return NaN;
      } else {
        throw new Error();
      }
    case 'I':
      if (match(p, 'Infinity')) {
        p.idx += 8;
        return Infinity;
      } else {
        throw new Error();
      }
    case '-':
      if (str[p.idx + 1] === 'I' && match(p, '-Infinity')) {
        p.idx += 9;
        return -Infinity;
      } else {
        return parseNumber(p);
      }
    case '+':
      if (str[p.idx + 1] === 'I' && match(p, '+Infinity')) {
        p.idx += 9;
        return Infinity;
      } else {
        throw new Error();
      }
    default:
      if (chr >= '0' && chr <= '9') {
        return parseNumber(p);
      } else {
        throw new Error();
      }
  }
};

export const parseIdentifier = (input) => {
  let p = buildParser(input);
  let { str } = p;
  let chr = str[p.idx];
  let value = [];

  let q = chr === '`' ? chr : null;
  if (q) {
    chr = str[++p.idx];
  }

  let lit, esc;
  do {
    lit = null;
    esc = null;
    if (chr === '\\') {
      esc = parseEscape(p);
      chr = str[p.idx];
    } else {
      if (!q) {
        if (!value.length) {
          if (canStartIdentifier(chr)) {
            lit = chr;
            value.push(chr);
            chr = str[++p.idx];
          } else {
            throw new Error();
          }
        }

        while (chr && canContinueIdentifier(chr)) {
          lit = chr;
          value.push(chr);
          chr = str[++p.idx];
        }
      } else {
        while (!'`\\\r\n'.includes(chr)) {
          lit = chr;
          value.push(chr);
          chr = str[++p.idx];
        }
      }
    }
  } while (lit || esc);

  if (q) {
    if (chr !== '`') throw new Error();
    chr = str[++p.idx];
  }
  return value.join('');
};

export const parseCommand = (command) => {
  let p = buildParser(command);
  let { str } = p;
  let chr = str[p.idx];

  let verb = parseIdentifier(p);

  chr = str[p.idx];

  if (chr !== '(') throw new Error();
  chr = str[++p.idx];

  let args = [];

  while (chr === ' ') {
    chr = str[++p.idx];
  }

  let first = true;
  while (first || chr === ',') {
    if (!first && chr === ',') {
      chr = str[++p.idx];
      while (chr === ' ') {
        chr = str[++p.idx];
      }
    }

    if (chr === ')') break;

    let value = parseExpression(p);
    chr = str[p.idx];

    args.push(value);

    while (chr === ' ') {
      chr = str[++p.idx];
    }
    first = false;
  }

  if (chr !== ')') throw new Error();
  chr = str[++p.idx];

  return freezeRecord({ verb, arguments: args });
};

let buildTagParser = (tag) => {
  switch (typeof tag) {
    case 'string':
      return { idx: 0, str: tag };
    case 'object':
      if (tag.type) {
        throw new Error();
      } else {
        return tag;
      }
  }
};

let flagsCache = new Map();

export const parseFlags = (input, hash) => {
  let p = buildParser(input);
  let { str } = p;
  let chr = str[p.idx];
  let token = false;
  let component = false;
  let object = false;
  let array = false;
  let shift = false;

  let flagsStr = '';

  if (chr === '*') {
    flagsStr += chr;
    chr = str[++p.idx];
    token = true;
  }

  if (chr === '(') {
    flagsStr += chr;
    chr = str[++p.idx];
    component = true;
  }

  if (chr === '{') {
    flagsStr += chr;
    chr = str[++p.idx];
    object = true;
  }

  if (chr === '[') {
    flagsStr += chr;
    chr = str[++p.idx];
    array = true;
  }

  if (chr === '^') {
    flagsStr += chr;
    chr = str[++p.idx];
    shift = true;
  }

  if (object && array) throw new Error();
  if (token && (object || array)) throw new Error();
  if (shift && (token || object || array || component || hash)) throw new Error();

  let cached = flagsCache.get(flagsStr);
  let flags = cached || freezeRecord({ hash, component, token, object, array, shift });
  if (!cached) flagsCache.set(flagsStr, flags);
  return flags;
};

export const parseOpen = (tag) => {
  let p = buildTagParser(tag);
  let { str } = p;
  let chr = str[p.idx];
  let hash = false;

  if (chr === '#') {
    chr = str[++p.idx];
    hash = true;
  }

  if (chr !== '<') throw new Error();
  chr = str[++p.idx];

  let flags = parseFlags(p, hash);

  chr = str[p.idx];

  let type = null;
  let name = null;

  if (chr === '_') {
    chr = str[++p.idx];
    type = Symbol.for('_');

    if (chr === '_') {
      chr = str[++p.idx];
      type = Symbol.for('__');
    }
  }

  if (type === Symbol.for('__')) {
    if (flags.token) throw new Error();

    let depth = 1;
    if (chr >= '0' && chr <= '9') {
      depth = parseUnsignedInteger(p);
      chr = str[p.idx];
    }
    name = depth;
  }

  if (!` \t\r\n}]){'"/>`.includes(chr)) {
    name = parseIdentifier(p);
    chr = str[p.idx];
  }

  if (flags.object) {
    if (chr !== '}') throw new Error();
    chr = str[++p.idx];
  } else if (flags.array) {
    if (chr !== ']') throw new Error();
    chr = str[++p.idx];
  }

  if (flags.component) {
    if (chr !== ')') throw new Error();
    chr = str[++p.idx];
  }

  while (chr === ' ') {
    chr = str[++p.idx];
  }

  let literalValue = null;

  if (`'"b`.includes(chr) || (chr === '@' && str[p.idx + 1] === '@')) {
    literalValue = buildTag_(LiteralTag, parseLiteral(p));
    chr = str[p.idx];

    while (chr === ' ') chr = str[++p.idx];
  }

  let attributes = freezeRecord({});

  if (chr === '{') {
    attributes = parseObject(p);
    chr = str[p.idx];

    while (chr === ' ') chr = str[++p.idx];
  }

  let events = freezeRecord({});
  if (chr === '@' && str[p.idx + 1] === '{') {
    chr = str[++p.idx];
    events = parseMapping(p);
    chr = str[p.idx];

    while (chr === ' ') chr = str[++p.idx];
  }

  let isSelfClosing = false;

  if (chr === '/') {
    chr = str[++p.idx];
    isSelfClosing = true;
  }

  if (chr === '>') {
    chr = str[++p.idx];
  }

  if (isString(tag) && p.idx !== str.length) throw new Error();

  return buildOpen(flags, type, name, literalValue, attributes, events, isSelfClosing);
};

export const parseReferenceFlags = (input) => {
  let p = buildTagParser(input);
  let { str } = p;
  let chr = str[p.idx];
  let array = false;
  let intrinsic = false;
  let hasGap = false;

  if (chr === '[') {
    chr = str[++p.idx];
    array = true;
    if (chr !== ']') throw new Error();
    chr = str[++p.idx];
  }

  if (chr === '*') {
    chr = str[++p.idx];
    intrinsic = true;
  }

  if (chr === '$') {
    chr = str[++p.idx];
    hasGap = true;
  }

  return freezeRecord({ array, intrinsic, hasGap });
};

export const parseReference = (tag) => {
  let p = buildTagParser(tag);
  let { str } = p;
  let chr = str[p.idx];
  let type = null;
  let name = null;

  if ('.#_'.includes(chr)) {
    type = chr;
    chr = str[++p.idx];
  }

  if (type === '.' && chr === '.') {
    type = '..';
    chr = str[++p.idx];
  } else if (type === '_' && chr === '_') {
    type = '__';
    chr = str[++p.idx];
  }

  let quotedIdent = chr === '`';
  if (!type || (type === '#' && canStartIdentifier(chr))) {
    name = parseIdentifier(p);
    chr = str[p.idx];
    if (name.length === 1 && name >= 'a' && name <= 'z' && !quotedIdent) throw new Error();
  }
  if (!type && !quotedIdent && name === 'null') throw new Error();

  let flags = parseReferenceFlags(p);
  chr = str[p.idx];

  if (chr !== ':') throw new Error();
  chr = str[++p.idx];

  if (isString(tag) && p.idx !== p.str.length) throw new Error();

  return buildReference(type, name, flags);
};

export const parseLiteral = (tag) => {
  let p = buildTagParser(tag);
  let { str } = p;
  let chr = str[p.idx];

  let cookedValue = null;
  let value = null;

  if (chr === '@') {
    chr = str[++p.idx];

    cookedValue = parseString(p);
    chr = str[p.idx];

    while (chr === ' ') {
      chr = str[++p.idx];
    }

    if (chr !== '@') throw new Error();
    chr = str[++p.idx];
    if (chr !== '@') throw new Error();
    chr = str[++p.idx];

    value = parseString(p);
    chr = str[p.idx];
  } else {
    value = parseString(p);
    chr = str[p.idx];
  }

  if (isString(tag) && p.idx !== p.str.length) throw new Error();
  return buildLiteral(value, cookedValue);
};

export const parseClose = (tag) => {
  let p = buildTagParser(tag);
  if (!match(p, '</>')) throw new Error();
  p.idx += 3;

  if (isString(tag) && p.idx !== p.str.length) throw new Error();

  return buildClose();
};

export const parseGap = (tag) => {
  let p = buildTagParser(tag);
  let isComponent = false;
  if (match(p, '<//>')) {
    p.idx += 4;
  } else if (match(p, '<(//)>')) {
    isComponent = true;
    p.idx += 6;
  } else {
    throw new Error();
  }

  if (isString(tag) && p.idx !== p.str.length) throw new Error();
  return buildGap(isComponent);
};

export const parseNull = (tag) => {
  let p = buildTagParser(tag);
  if (!match(p, 'null ')) throw new Error();
  p.idx += 5;

  if (isString(tag) && p.idx !== p.str.length) throw new Error();

  return buildNull();
};

export const parseShift = (tag) => {
  let p = buildTagParser(tag);
  if (!match(p, '^^^')) throw new Error();
  p.idx += 3;
  if (isString(tag) && p.idx !== p.str.length) throw new Error();

  return buildShift();
};

export const parseBinary = (tag) => {
  let p = buildTagParser(tag);
  let { str } = p;
  let chr = str[p.idx];

  if (chr !== 'b') throw new Error();
  chr = str[++p.idx];

  let value = parseString(p);
  chr = str[p.idx];

  if (isString(tag) && p.idx !== p.str.length) throw new Error();

  return buildBinary(value);
};

export const parseBase64 = (input) => {
  let p = buildParser(input);
  let { str } = p;
  let chr = str[p.idx];

  let content = '';

  while (
    inRange(chr, 'a', 'z') ||
    inRange(chr, 'A', 'Z') ||
    inRange(chr, '0', '9') ||
    '=+/'.includes(chr)
  ) {
    content += chr;
    chr = str[++p.idx];
  }

  return content;
};

export const parseHash = (tag) => {
  let p = buildTagParser(tag);

  if (!match(p, '##')) throw new Error();
  p.idx += 2;

  let hash = parseBase64(p);

  if (!match(p, '##')) throw new Error();
  p.idx += 2;

  return buildHash(hash);
};

export const parseSums = (tag) => {
  let p = buildTagParser(tag);
  let { str } = p;
  let chr = str[p.idx];
  let values = [];

  if (!match(p, '#[')) throw new Error();
  p.idx += 2;
  chr = str[p.idx];

  while (chr === ' ') {
    chr = str[++p.idx];
  }

  let first = true;
  while (first || chr === ',') {
    if (!first && chr === ',') {
      chr = str[++p.idx];
      while (chr === ' ') {
        chr = str[++p.idx];
      }
    }

    if (chr === ']') break;

    let value = parseExpression(p);
    chr = str[p.idx];

    values.push(value);

    while (chr === ' ') {
      chr = str[++p.idx];
    }
    first = false;
  }

  while (chr === ' ') {
    chr = str[++p.idx];
  }

  if (!match(p, ']#')) throw new Error();
  p.idx += 2;
  chr = str[p.idx];

  return buildSums(values);
};

export const parseIdentifierPath = (p) => {
  let { str } = buildParser(p);
  let chr = str[p.idx];
  let segments = [];

  let sep = true;
  while (sep) {
    segments.push(parseIdentifier(p));
    chr = str[p.idx];

    sep = chr === '.' ? chr : null;
  }

  return freezeRecord(segments);
};

export const parseAttribute = (tag) => {
  let p = buildTagParser(tag);
  let { str } = p;
  let chr = str[p.idx];

  if (chr !== '{') throw new Error();
  chr = str[++p.idx];

  while (chr === ' ') {
    chr = str[++p.idx];
  }

  let key = parseIdentifierPath(p);
  chr = str[p.idx];

  if (chr !== ':') throw new Error();
  chr = str[++p.idx];

  while (chr === ' ') {
    chr = str[++p.idx];
  }

  let value = parseExpression(p);
  chr = str[p.idx];

  while (chr === ' ') {
    chr = str[++p.idx];
  }

  if (chr !== '}') throw new Error();
  chr = str[++p.idx];

  if (isString(tag) && p.idx !== p.str.length) throw new Error();

  return buildAttribute(key, value);
};

export const parseBinding = (tag) => {
  let p = buildTagParser(tag);
  let { str } = p;
  let chr = str[p.idx];
  let type = null;
  let name = null;

  if (chr !== ':') throw new Error();
  chr = str[++p.idx];

  if (chr === '.' && str[p.idx + 1] === '.') {
    p.idx += 2;
    type = Symbol.for('..');
  } else {
    name = Symbol.for(parseIdentifier(p));
    chr = str[p.idx];
  }

  if (chr !== ':') throw new Error();
  chr = str[++p.idx];

  if (isString(tag) && p.idx !== p.str.length) throw new Error();

  return buildBinding(type, name);
};

export const parseDoctype = (tag) => {
  let p = buildTagParser(tag);
  let { str } = p;
  let chr = str[p.idx];

  if (chr !== '<' || str[p.idx + 1] !== '!') throw new Error();
  p.idx += 2;

  let version = parseUnsignedInteger(p);
  chr = str[p.idx];

  if (!match(p, ':cstml')) throw new Error();
  p.idx += 6;
  chr = str[p.idx];

  while (chr === ' ') {
    chr = str[++p.idx];
  }

  let attributes = freezeRecord({});

  if (chr === '{') {
    attributes = parseObject(p);
    chr = str[p.idx];

    while (chr === ' ') chr = str[++p.idx];
  }

  if (chr !== '>') throw new Error();
  chr = str[++p.idx];

  if (isString(tag) && p.idx !== p.str.length) throw new Error();

  return buildDoctype(version, attributes);
};

export const parseMux = (tag) => {
  let p = buildTagParser(tag);
  let { str } = p;
  let chr = str[p.idx];

  if (chr !== '<') throw new Error();
  chr = str[++p.idx];

  let processPath = [];
  let stream = 1;

  if (!inRange(chr, '0', '9')) throw new Error();

  do {
    let digits = [];
    while (chr >= '0' && chr <= '9') {
      digits.push(chr);
      chr = str[++p.idx];
    }
    processPath.push(parseInt(digits.join(''), 10));
  } while (chr === '.');

  if (chr === '-') {
    chr = str[++p.idx];
    if ('1234'.includes(chr)) {
      stream = parseInt(chr, 10);
      chr = str[++p.idx];
    }
  }

  if (chr !== '>') throw new Error();
  chr = str[++p.idx];

  return buildMux(processPath, stream);
};

export const __parseTag = (p) => {
  let tagType = __parseTagType(p);

  switch (tagType) {
    case DoctypeTag:
      return buildTag_(tagType, parseDoctype(p));
    case AttributeTag:
      return buildTag_(tagType, parseAttribute(p));
    case OpenTag:
      return buildTag_(tagType, parseOpen(p));
    case ReferenceTag:
      return buildTag_(tagType, parseReference(p));
    case BindingTag:
      return buildTag_(tagType, parseBinding(p));
    case LiteralTag:
      return buildTag_(tagType, parseLiteral(p));
    case BinaryTag:
      return buildTag_(tagType, parseBinary(p));
    case CloseTag:
      return buildTag_(tagType, parseClose(p));
    case GapTag:
      return buildTag_(tagType, parseGap(p));
    case NullTag:
      return buildTag_(tagType, parseNull(p));
    case ShiftTag:
      return buildTag_(tagType, parseShift(p));
    case HashTag:
      return buildTag_(tagType, parseHash(p));
    case SumsTag:
      return buildTag_(tagType, parseSums(p));
    case Property:
    case TreeNode:
    case GapNode:
    case NullNode:
    default:
      throw new Error();
  }
};

export const parseTag = (tag) => {
  // TODO remove this?
  if (isFunction(tag)) {
    return buildTag_(Function, tag);
  } else if (isPlainObject(tag)) {
    return buildTag_(Object_, tag);
  } else if (isArray(tag)) {
    if (!_validNodes.has(tag)) throw new Error();
    let node = tag;
    let sigilTag = node[0];

    switch (parseTagType(sigilTag)) {
      case OpenTag:
        return buildTag_(TreeNode, node);
      case GapTag:
        return buildTag_(GapNode, node);
      case NullTag:
        return buildTag_(NullNode, node);
      case ReferenceTag:
      case ShiftTag:
      case EmptyTag:
        return buildTag_(Property, node);
      case BindingTag:
        return buildTag_(BindingsNode, node);
      default:
        throw new Error();
    }
  }
  if (tag === '') return buildEmptyTag();
  if (tag == null) return null;

  let p = buildTagParser(tag);

  return __parseTag(p);
};

export const parseStreamTag = (tag) => {
  if (isObject(tag) && tag.type === Property) return tag;
  let p = buildTagParser(tag);
  if (tag == null) return null;

  let tagType = parseStreamTagType(p);

  return tagType === MuxTag ? buildTag_(tagType, parseMux(tag)) : parseTag(tag);
};

const symbolName = (name) => {
  return isString(name) ? Symbol.for(name) : name;
};

let buildTag_ = (type, value) => {
  return freezeRecord({ type, value });
};

export const emptyTag = buildTag_(EmptyTag, freezeRecord({}));
_validEmpties.add(emptyTag.value);

export const buildEmptyTag = () => {
  return emptyTag;
};

export const buildDocumentTag = (doctypeTag, tree) => {
  let tag = buildTag_(Document, freezeRecord({ doctypeTag, tree }));
  _validDocuments.add(tag.value);
  return tag;
};

export const defaultReferenceFlags = freezeRecord({
  array: false,
  intrinsic: false,
  hasGap: false,
});

export const buildReferenceTag = (type = null, name = null, flags = defaultReferenceFlags) => {
  return buildTag_(ReferenceTag, buildReference(type, name, flags));
};

export const buildReference = (type = null, name = null, flags = defaultReferenceFlags) => {
  if (!Object.isFrozen(flags)) throw new Error();
  let { array, intrinsic, hasGap } = flags;

  if (type != null && !['_', '__', '.', '#'].includes(type)) throw new Error();
  if (type && ['_', '#'].includes(type) && (intrinsic || hasGap)) throw new Error();

  if (name != null && (!isString(name) || !name)) throw new Error();

  if (hasGap && intrinsic) throw new Error();
  if (array && ['_', '#'].includes(type)) throw new Error();

  array = !!array;
  intrinsic = !!intrinsic;
  hasGap = !!hasGap;

  let type_ = type == null && name == null ? '.' : type;

  let reference = freezeRecord({
    type: type_,
    name,
    flags: freezeRecord({ array, intrinsic, hasGap }),
  });
  _validReferences.add(reference);
  return reference;
};

export const buildHash = (value) => {
  if (!isString(value)) throw new Error();

  let hash = freezeRecord({ value });
  _validHashes.add(hash);
  return hash;
};

export const buildHashTag = (value) => {
  return buildTag_(HashTag, buildHash(value));
};

export const buildSums = (sums) => {
  if (sums.length !== 6) throw new Error();
  if (isArray(sums[0]) && !isFrozen(sums[1])) throw new Error();
  if (!Number.isFinite(sums[1])) throw new Error();
  if (!Number.isFinite(sums[2])) throw new Error();
  if (!Number.isFinite(sums[3])) throw new Error();

  freezeRecord(sums);
  _validSums.add(sums);
  return sums;
};

export const buildSumsTag = (sums) => {
  return buildTag_(SumsTag, buildSums(sums));
};

export const nullTag = buildTag_(NullTag, freezeRecord({}));
_validNulls.add(nullTag.value);

export const buildNull = () => {
  return nullTag.value;
};

export const buildNullTag = () => {
  return nullTag;
};

export const buildBinding = (type, name) => {
  let type_ = isString(type) ? Symbol.for(type) : type;
  let name_ = isString(name) ? Symbol.for(name) : name;
  if (type_ && (!isSymbol(type_) || !['..', '_'].includes(type_.desription))) throw new Error();
  if (name_ && !isSymbol(name_)) throw new Error();
  if (type_ && name_) throw new Error();

  let binding = freezeRecord({ type: type_, name: name_ });
  _validBindings.add(binding);
  return binding;
};

export const buildBindingTag = (type, name) => {
  return buildTag_(BindingTag, buildBinding(type, name));
};

export const buildMux = (processPath, stream) => {
  if (stream && !(stream >= 1 && stream <= 4)) throw new Error();

  let mux = freezeRecord({ processPath, stream });
  _validMuxes.add(mux);
  return mux;
};

export const buildMuxTag = (processPath, stream) => {
  return buildTag_(MuxTag, buildMux(processPath, stream));
};

export const buildGap = (isComponent = false) => {
  let gap = freezeRecord({ isComponent });
  _validGaps.add(gap);
  return gap;
};

export const buildGapTag = () => {
  return buildTag_(GapTag, buildGap());
};

export const buildShift = (trivia = false) => {
  if (typeof trivia !== 'boolean') throw new Error();
  let shift = freezeRecord({ trivia });
  _validShifts.add(shift);
  return shift;
};

export const buildShiftTag = (trivia) => {
  return buildTag_(ShiftTag, buildShift(trivia));
};

export const buildBinary = (value) => {
  if (!isString(value) || !value) throw new Error();
  // TODO is the string valid base64
  let binaryLiteral = freezeRecord({ value });
  _validBinaryLiterals.add(binaryLiteral);
  return binaryLiteral;
};

export const buildBinaryTag = (value) => {
  return buildTag_(BinaryTag, buildBinary(value));
};

export const buildLiteral = (value, cookedValue = null) => {
  if (!value || !isString(value)) throw new Error('invalid literal');
  if (cookedValue && !isString(value)) throw new Error('invalid escape literal');
  let literal = freezeRecord({ value, cookedValue });
  _validLiterals.add(literal);
  return literal;
};

export const buildLiteralTag = (value, cookedValue = null) => {
  return buildTag_(LiteralTag, buildLiteral(value, cookedValue));
};

export const buildDoctype = (version = 0, attributes = freezeRecord({})) => {
  if (!isDeepRecord(attributes)) throw new Error();

  let doctype = freezeRecord({ doctype: 'cstml', version, attributes });
  _validDoctypes.add(doctype);
  return doctype;
};

export const buildDoctypeTag = (version = 0, attributes = freezeRecord({})) => {
  return buildTag_(DoctypeTag, buildDoctype(version, attributes));
};

export const defaultFlags = freezeRecord({
  hash: false,
  component: false,
  array: false,
  object: false,
  token: false,
  shift: false,
});

export const buildOpen = (
  flags = defaultFlags,
  type = '__',
  name = null,
  literalValue = null,
  attributes = freezeRecord({}),
  events = freezeRecord({}),
  isSelfClosing = !!literalValue,
) => {
  let isToken = flags.token;
  let isComponent = flags.component;
  let isObject = flags.object;
  let isArray = flags.array;
  let isShift = flags.shift;

  let type_ = symbolName(type);
  if (!isDeepRecord(attributes)) throw new Error();
  if (!isDeepRecord(events)) throw new Error();
  if (literalValue && ![LiteralTag, BinaryTag].includes(literalValue.type)) {
    throw new Error();
  }
  if (!type && !name && !isToken && literalValue != null) throw new Error();
  if (literalValue != null && !isSelfClosing) throw new Error();

  if (isString(literalValue)) throw new Error();

  if (isObject && isArray) throw new Error();

  if (type_ && ![Symbol.for('_'), Symbol.for('__')].includes(type_)) throw new Error();
  if ((isToken || type_ === Symbol.for('_')) && (isObject || isArray)) throw new Error();
  if (!hasOwn(flags, 'token')) throw new Error();

  let openNode = freezeRecord({
    isToken,
    isComponent,
    isObject,
    isArray,
    isShift,
    name: type_ === Symbol.for('__') ? null : symbolName(name),
    type: type_,
    depth: name && type_ === Symbol.for('__') ? name ?? 1 : 1,
    literalValue,
    attributes,
    events,
    isSelfClosing,
  });
  _validOpenNodes.add(openNode);
  return openNode;
};

export const buildOpenTag = (
  flags = defaultFlags,
  type = '__',
  name = null,
  literalValue = null,
  attributes = freezeRecord({}),
  events = freezeRecord({}),
  isSelfClosing = literalValue != null,
) => {
  return buildTag_(
    OpenTag,
    buildOpen(flags, type, name, literalValue, attributes, events, isSelfClosing),
  );
};

export const buildClose = () => {
  return freezeRecord({});
};

export const buildCloseTag = () => {
  return buildTag_(CloseTag, buildClose());
};

export const buildAttribute = (key, value) => {
  if (!key?.length) throw new Error();

  return freezeRecord({ path: key, value });
};

export const buildAttributeTag = (key, value) => {
  return buildTag_(AttributeTag, buildAttribute(key, value));
};

export const startsNode = (tag) => {
  let tagType = parseTagType(tag);
  return [OpenTag, NullTag, GapTag].includes(tagType);
};

export const endsNode = (tag) => {
  let tagType = parseTagType(tag);
  if ([CloseTag, NullTag, GapTag].includes(tagType)) return true;

  return tagType === OpenTag ? parseTag(tag).value.isSelfClosing : false;
};
