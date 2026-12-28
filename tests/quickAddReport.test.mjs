import assert from 'node:assert/strict';
import test from 'node:test';
import { parseQuickEntries } from '../client/src/utils/quickAdd.ts';
import { sumByCurrency, toCsv } from '../client/src/utils/money.ts';

test('quick add reads quantities without breaking model names', () => {
    const read = (text) => parseQuickEntries(text).map(({ name, quantity }) => [name, quantity]);
    assert.deepEqual(read('Pil x4'), [['Pil', 4]]);
    assert.deepEqual(read('Pil ×12'), [['Pil', 12]]);
    assert.deepEqual(read('3x bardak'), [['bardak', 3]]);
    assert.deepEqual(read('BMW X3'), [['BMW X3', 1]]);
    assert.deepEqual(read('iPhone 15'), [['iPhone 15', 1]]);
    assert.deepEqual(read('Pil x0'), [['Pil', 1]]);
    assert.deepEqual(read('- Matkap\n\n2) Çekiç x2\r\n• Testere'), [['Matkap', 1], ['Çekiç', 2], ['Testere', 1]]);
    assert.equal(read(Array.from({ length: 150 }, (_, i) => `Eşya ${i}`).join('\n')).length, 100);
    assert.deepEqual(read(' \n '), []);
});

test('value report keeps currencies apart and adds cents exactly', () => {
    assert.deepEqual(sumByCurrency([
        { invoice_price: '0.10', invoice_currency: 'EUR' },
        { invoice_price: '0.20', invoice_currency: 'EUR' },
        { invoice_price: '1500', invoice_currency: 'TRY' },
        { invoice_price: '', invoice_currency: 'TRY' },
        { invoice_price: 'abc', invoice_currency: 'TRY' }
    ]), [['TRY', 1500], ['EUR', 0.3]]);
});

test('spreadsheet export quotes text, follows the decimal sign and never carries formulas', () => {
    assert.equal(toCsv([['Ad', 'Fiyat'], ['Kablo; "uzun"', 12.5], ['=HYPERLINK("x")', 3]], 'tr'),
        '\uFEFFAd;Fiyat\r\n"Kablo; ""uzun""";12,5\r\n"\'=HYPERLINK(""x"")";3');
    assert.equal(toCsv([['A', 1.5]], 'en'), '\uFEFFA,1.5');
});
