export interface ParsedProblem {
  title: string;
  timeLimit: string;
  memoryLimit: string;
  statementHtml: string;
  inputSpecificationHtml: string;
  outputSpecificationHtml: string;
  examples: Array<{ input: string; output: string }>;
  noteHtml: string;
  rating: number | null;
  tags: string[];
}

export const parseProblem = (doc: Document): ParsedProblem | null => {
  const container = doc.querySelector('.problem-statement');
  if (!container) return null;

  // Extract Title
  const titleEl = container.querySelector('.header .title');
  const title = titleEl ? titleEl.textContent?.trim() || '' : '';

  // Extract limits
  const timeLimitEl = container.querySelector('.header .time-limit');
  let timeLimit = '';
  if (timeLimitEl) {
    // Extract only the limit part, e.g., "2 seconds" from "time limit per test 2 seconds"
    const text = timeLimitEl.textContent || '';
    const match = text.match(/(?:time limit per test|тест\-предел времени)\s*(.+)/i);
    timeLimit = match ? match[1].trim() : text.replace(/time limit per test/i, '').trim();
  }

  const memoryLimitEl = container.querySelector('.header .memory-limit');
  let memoryLimit = '';
  if (memoryLimitEl) {
    // Extract only the limit part, e.g., "256 megabytes"
    const text = memoryLimitEl.textContent || '';
    const match = text.match(/(?:memory limit per test|тест\-лимит памяти)\s*(.+)/i);
    memoryLimit = match ? match[1].trim() : text.replace(/memory limit per test/i, '').trim();
  }

  // Extract statement (everything after header and before input-specification)
  const header = container.querySelector('.header');
  const inputSpec = container.querySelector('.input-specification');
  const outputSpec = container.querySelector('.output-specification');
  const sampleTests = container.querySelector('.sample-tests');

  let statementHtml = '';
  if (header) {
    let nextNode = header.nextSibling;
    const endNode = inputSpec || outputSpec || sampleTests;
    while (nextNode && nextNode !== endNode) {
      if (nextNode.nodeType === Node.ELEMENT_NODE) {
        statementHtml += (nextNode as Element).outerHTML;
      } else if (nextNode.nodeType === Node.TEXT_NODE) {
        statementHtml += nextNode.textContent || '';
      }
      nextNode = nextNode.nextSibling;
    }
  }

  // Extract input/output specifications
  const inputSpecificationHtml = inputSpec ? inputSpec.innerHTML.replace(/<div class="section-title">.*?<\/div>/i, '') : '';
  const outputSpecificationHtml = outputSpec ? outputSpec.innerHTML.replace(/<div class="section-title">.*?<\/div>/i, '') : '';

  // Extract note
  const noteEl = container.querySelector('.note');
  const noteHtml = noteEl ? noteEl.innerHTML.replace(/<div class="section-title">.*?<\/div>/i, '') : '';

  // Extract examples
  const examples: Array<{ input: string; output: string }> = [];
  const testCases = container.querySelectorAll('.sample-test, .sample-tests');

  testCases.forEach((testCase) => {
    const inputs = testCase.querySelectorAll('.input');
    const outputs = testCase.querySelectorAll('.output');

    for (let i = 0; i < inputs.length; i++) {
      const inPre = inputs[i].querySelector('pre');
      const outPre = outputs[i] ? outputs[i].querySelector('pre') : null;

      if (inPre) {
        // Codeforces sample inputs can format lines inside sub-divs or raw text.
        // We clean up line breaks to make it simple text.
        let inputVal = '';
        if (inPre.querySelectorAll('.test-example-line').length > 0) {
          inputVal = Array.from(inPre.querySelectorAll('.test-example-line'))
            .map(el => el.textContent || '')
            .join('\n');
        } else {
          // Replace <br> with newlines if present, else take textContent
          const clone = inPre.cloneNode(true) as HTMLElement;
          clone.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
          inputVal = clone.textContent || '';
        }

        let outputVal = '';
        if (outPre) {
          if (outPre.querySelectorAll('.test-example-line').length > 0) {
            outputVal = Array.from(outPre.querySelectorAll('.test-example-line'))
              .map(el => el.textContent || '')
              .join('\n');
          } else {
            const clone = outPre.cloneNode(true) as HTMLElement;
            clone.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
            outputVal = clone.textContent || '';
          }
        }

        examples.push({
          input: inputVal.trim(),
          output: outputVal.trim()
        });
      }
    }
  });

  // Extract tags and rating from sidebar
  let rating: number | null = null;
  const tags: string[] = [];

  // Problem tags sidebar typically contains tag boxes.
  // We scan the document sidebar or entire page for tags.
  const tagElements = doc.querySelectorAll('.tag-box');
  tagElements.forEach((el) => {
    const text = el.textContent?.trim() || '';
    if (text.startsWith('*')) {
      const r = parseInt(text.replace('*', ''), 10);
      if (!isNaN(r)) {
        rating = r;
      }
    } else {
      if (text && !text.includes('difficulty') && !text.includes('сложность')) {
        tags.push(text);
      }
    }
  });

  return {
    title,
    timeLimit,
    memoryLimit,
    statementHtml,
    inputSpecificationHtml,
    outputSpecificationHtml,
    examples,
    noteHtml,
    rating,
    tags
  };
};
