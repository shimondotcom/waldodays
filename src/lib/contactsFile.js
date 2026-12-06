// Reads names and email addresses from an uploaded contacts file (CSV, or any
// text with email addresses in it). Used by Connections → Import → Upload file.
export function parseContactsFile(text, filename) {
  const contacts = [];
  const lines = text.split('\n');

  // Try to detect CSV format
  if (filename.toLowerCase().endsWith('.csv')) {
    const headers = lines[0]?.toLowerCase().split(',').map(h => h.trim().replace(/"/g, ''));

    // Google CSV handling: Look for email columns that aren't "Type" columns
    const emailIndices = headers.reduce((acc, h, i) => {
      if ((h.includes('email') || h.includes('e-mail') || h === 'mail') && !h.includes('type')) {
        acc.push(i);
      }
      return acc;
    }, []);

    // Name column detection
    let nameIdx = headers.findIndex(h => h === 'name' || h === 'full name' || h === 'display name');
    if (nameIdx === -1) {
      nameIdx = headers.findIndex(h => 
        (h.includes('name') || h.includes('first')) && 
        !h.includes('type') && 
        !h.includes('yomi')
      );
    }

    for (let i = 1; i < lines.length; i++) {
      const values = parseCSVLine(lines[i]);

      // Try to find a valid email in any of the candidate columns
      let email = '';
      for (const idx of emailIndices) {
        const val = values[idx]?.trim().replace(/"/g, '');
        if (val && val.includes('@')) {
          email = val;
          break;
        }
      }

      const name = values[nameIdx]?.trim().replace(/"/g, '') || '';

      if (email && email.includes('@') && !contacts.some(c => c.email === email)) {
        contacts.push({ email, name: name || email.split('@')[0] });
      }
    }
  } else {
    // Try to extract emails from any text
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    const matches = text.match(emailRegex) || [];
    matches.forEach(email => {
      if (!contacts.find(c => c.email === email)) {
        contacts.push({ email, name: email.split('@')[0] });
      }
    });
  }

  return contacts;
}

function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}
