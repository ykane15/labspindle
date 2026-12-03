// =====================================================================
// Focused tests for normalizeSavePath.
// Run with: node --loader ./node_modules/esbuild-register/index.js src/lib/pathUtils.test.ts
// Or compile with esbuild and run the output.
// =====================================================================

import { normalizeSavePath } from './pathUtils';

function assertEqual(actual: string, expected: string, label: string) {
  if (actual !== expected) {
    console.error(`FAIL ${label}`);
    console.error(`  expected: ${expected}`);
    console.error(`  actual:   ${actual}`);
    process.exitCode = 1;
  } else {
    console.log(`PASS ${label}`);
  }
}

// 1. /tmp absolute path typed into a save dialog in ~/Desktop
assertEqual(
  normalizeSavePath('/Users/ykane/Desktop/:tmp:labspindle-smoke:test1.docx'),
  '/tmp/labspindle-smoke/test1.docx',
  '/tmp path with colons restored'
);

// 2. Home-directory path typed into a save dialog in ~/Desktop
assertEqual(
  normalizeSavePath('/Users/ykane/Desktop/:Users:ykane:Documents:report.docx'),
  '/Users/ykane/Documents/report.docx',
  'home-directory path with colons restored'
);

// 3. Path with spaces
assertEqual(
  normalizeSavePath('/Users/ykane/Desktop/:tmp:my folder:file name.docx'),
  '/tmp/my folder/file name.docx',
  'path with spaces restored'
);

// 4. Path with Unicode
assertEqual(
  normalizeSavePath('/Users/ykane/Desktop/:tmp:实验室:数据.docx'),
  '/tmp/实验室/数据.docx',
  'Unicode path restored'
);

// 5. Legitimate filename with a colon (not an absolute path) is preserved
assertEqual(
  normalizeSavePath('/Users/ykane/Desktop/notes:draft.docx'),
  '/Users/ykane/Desktop/notes:draft.docx',
  'legitimate colon filename preserved'
);

// 6. Normal absolute path unchanged
assertEqual(
  normalizeSavePath('/tmp/labspindle-smoke/test1.docx'),
  '/tmp/labspindle-smoke/test1.docx',
  'normal absolute path unchanged'
);

// 7. Relative path unchanged
assertEqual(
  normalizeSavePath('documents/report.docx'),
  'documents/report.docx',
  'relative path unchanged'
);

// 8. Empty string unchanged
assertEqual(normalizeSavePath(''), '', 'empty string unchanged');

// 9. Path with no directory separator unchanged
assertEqual(normalizeSavePath('file.docx'), 'file.docx', 'bare filename unchanged');

console.log('All normalizeSavePath tests completed.');
