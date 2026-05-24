/* Helper script: extract PDF text to text file for inspection */
const fs = require('fs');
const path = require('path');
const { PDFParse } = require('pdf-parse');

const PDF_PATH = path.join(__dirname, '..',
  'Bazovaya_Kniga_Pravil_Dark_Heresy_Dark_Heresy_Rulebook_amp_amp_Inquisitor_39_s_Handbook_rus_1_7.pdf');

(async () => {
  const buffer = fs.readFileSync(PDF_PATH);
  const parser = new PDFParse({ data: buffer });
  const result = await parser.getText();
  console.log('Pages:', result.pages?.length || 'N/A');
  fs.writeFileSync(path.join(__dirname, '..', 'rulebook.txt'), result.text, 'utf-8');
  console.log('Saved to rulebook.txt, length:', result.text.length);
})();
