function parseEstateRuleCommand(rawText) {
  const ESTATE_RULE_SET_REGEX = /^\s*(?:hey\s+)?steward[,:\s-]*(?:set|update)\s+(?:estate\s+)?rule(?:\s+for\s+([a-z0-9_-]{2,64}))?\s*:\s*(.+)$/i;
  const ESTATE_RULE_CLEAR_REGEX = /^\s*(?:hey\s+)?steward[,:\s-]*(?:clear|remove)\s+(?:estate\s+)?rule(?:\s+for\s+([a-z0-9_-]{2,64}))?\s*$/i;
  const DEFAULT_RULE_TTL_HOURS = 72;

  const text = String(rawText || '').trim();
  if (!text) return null;

  const clearMatch = text.match(ESTATE_RULE_CLEAR_REGEX);
  if (clearMatch) {
    return {
      action: 'clear',
      communityHint: String(clearMatch[1] || '').trim().toLowerCase() || null,
      directive: '',
      ttlHours: 0
    };
  }

  const setMatch = text.match(ESTATE_RULE_SET_REGEX);
  if (!setMatch) return null;

  const communityHint = String(setMatch[1] || '').trim().toLowerCase() || null;
  const directiveRaw = String(setMatch[2] || '').trim();
  if (!directiveRaw) return null;

  const ttlMatch = directiveRaw.match(/\s+ttl\s*=\s*(\d{1,3})\s*h\s*$/i);
  const ttlHours = ttlMatch
    ? Math.max(1, Math.min(168, Number(ttlMatch[1] || DEFAULT_RULE_TTL_HOURS)))
    : DEFAULT_RULE_TTL_HOURS;
  const directive = ttlMatch
    ? directiveRaw.replace(/\s+ttl\s*=\s*\d{1,3}\s*h\s*$/i, '').trim()
    : directiveRaw;
  if (!directive) return null;

  return {
    action: 'set',
    communityHint,
    directive,
    ttlHours
  };
}

function runCase(name, text, expected) {
  const parsed = parseEstateRuleCommand(text);
  const ok = !!parsed
    && parsed.action === expected.action
    && parsed.communityHint === expected.communityHint
    && parsed.ttlHours === expected.ttlHours
    && parsed.directive === expected.directive;

  return {
    name,
    ok,
    input: text,
    parsed,
    expected
  };
}

function main() {
  const cases = [
    runCase(
      'Set rule with explicit estate and default TTL',
      'Steward, set estate rule for heritage_pilot_01: Prioritise heritage memory capture and ask for story context on photos.',
      {
        action: 'set',
        communityHint: 'heritage_pilot_01',
        directive: 'Prioritise heritage memory capture and ask for story context on photos.',
        ttlHours: 72
      }
    ),
    runCase(
      'Set rule with explicit TTL suffix',
      'Hey Steward: update rule for heritage_pilot_01: Always ask who is in each family photo ttl=96h',
      {
        action: 'set',
        communityHint: 'heritage_pilot_01',
        directive: 'Always ask who is in each family photo',
        ttlHours: 96
      }
    ),
    runCase(
      'Clear rule for estate',
      'Steward, clear estate rule for heritage_pilot_01',
      {
        action: 'clear',
        communityHint: 'heritage_pilot_01',
        directive: '',
        ttlHours: 0
      }
    )
  ];

  console.log('\nCAP.F Smoke Payload Matrix');
  console.log('==========================');
  for (const c of cases) {
    console.log(`${c.ok ? 'PASS' : 'FAIL'} :: ${c.name}`);
    console.log(`  input: ${c.input}`);
    console.log(`  parsed: ${JSON.stringify(c.parsed)}`);
  }

  const failed = cases.filter((c) => !c.ok);
  console.log('--------------------------');
  console.log(`Passed ${cases.length - failed.length}/${cases.length}`);
  if (failed.length > 0) {
    process.exit(1);
  }
}

main();
