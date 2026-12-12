// Short, original reading aids for common terms. Exact matches only.
// Translations and definitions are authored for this project.
export type GlossaryTerm = [
  english: string,
  chinese: string,
  spanish: string,
  enDefinition: string,
  zhDefinition: string,
]
const terms: GlossaryTerm[] = [
  [
    'abstract',
    '摘要',
    'resumen',
    'A brief account of the question, methods and findings of a paper.',
    '一篇论文中简述研究问题、方法和发现的部分。',
  ],
  [
    'algorithm',
    '算法',
    'algoritmo',
    'A sequence of steps for solving a class of problems.',
    '为解决一类问题而规定的一组步骤。',
  ],
  [
    'API|application programming interface',
    '应用程序编程接口',
    'interfaz de programación de aplicaciones',
    'A contract that tells software how to ask another component for data or an operation.',
    '约定软件如何向另一个组件请求数据或操作的接口。',
  ],
  [
    'attention',
    '注意力',
    'atención',
    'The act of directing your mind toward something.',
    '把心思集中到某件事上。',
  ],
  [
    'attention residue',
    '注意力残留',
    'residuo de atención',
    'After switching tasks, part of your attention stays with the previous task.',
    '切换任务后，部分注意力仍停留在上一件事上。',
  ],
  [
    'bookmark',
    '书签',
    'marcador',
    'A saved place you can return to while reading or browsing.',
    '为方便稍后返回而保存的阅读位置或网页。',
  ],
  [
    'browser',
    '浏览器',
    'navegador',
    'An application that retrieves and displays web pages.',
    '获取并呈现网页的应用程序。',
  ],
  [
    'cache',
    '缓存',
    'memoria caché',
    'A nearby copy of data kept to reduce the work of fetching it again.',
    '把常用数据的副本保存在附近，减少重复获取的开销。',
  ],
  [
    'citation',
    '引文',
    'cita',
    'A reference identifying the source of a statement or quotation.',
    '指明某个说法或引述出处的记录。',
  ],
  [
    'context',
    '上下文',
    'contexto',
    'Surrounding words or circumstances that help clarify the meaning.',
    '有助于理解某个表达的相邻文字或背景。',
  ],
  [
    'cookie',
    '网站 Cookie',
    'cookie del navegador',
    'A small piece of site data the browser can send back with later requests.',
    '浏览器保存、后续请求中可返回给网站的一小段数据。',
  ],
  [
    'CSS|Cascading Style Sheets',
    '层叠样式表',
    'hojas de estilo en cascada',
    'A language for specifying how a document looks and adapts to different screens.',
    '描述文档外观及其如何适应屏幕的语言。',
  ],
  [
    'dataset',
    '数据集',
    'conjunto de datos',
    'An organized collection of observations that can be analyzed together.',
    '按一定规则组织起来、可共同分析的一组观测数据。',
  ],
  [
    'DOI|digital object identifier',
    '数字对象标识符',
    'identificador de objeto digital',
    'A persistent identifier for a work such as a paper or dataset.',
    '为论文、数据集等对象分配的持久标识。',
  ],
  [
    'DOM|Document Object Model',
    '文档对象模型',
    'modelo de objetos del documento',
    'A tree of objects that lets programs inspect and modify a document.',
    '让程序能够读取和修改文档的树状对象结构。',
  ],
  [
    'evidence',
    '证据',
    'evidencia',
    'Information used to assess whether a claim holds.',
    '用于判断某个观点能否成立的材料。',
  ],
  [
    'extension|browser extension',
    '浏览器扩展',
    'extensión del navegador',
    'An add-on that introduces new features to a browser.',
    '为浏览器增加功能的附加程序。',
  ],
  [
    'focus',
    '专注',
    'concentración',
    'Keeping your attention on a chosen subject or task.',
    '把注意力持续放在选定的主题或任务上。',
  ],
  [
    'hello',
    '你好',
    'hola',
    'A greeting used when meeting someone or starting a conversation.',
    '见面或开始交谈时的问候语。',
  ],
  [
    'HTML|HyperText Markup Language',
    '超文本标记语言',
    'lenguaje de marcado de hipertexto',
    'A markup language for the content and structure of web pages.',
    '描述网页内容和结构的标记语言。',
  ],
  [
    'HTTP|Hypertext Transfer Protocol',
    '超文本传输协议',
    'protocolo de transferencia de hipertexto',
    'A protocol for exchanging requests and responses on the web.',
    '在网络上交换请求和响应的协议。',
  ],
  [
    'JSON|JavaScript Object Notation',
    'JavaScript 对象表示法',
    'notación de objetos de JavaScript',
    'A text format for values such as objects, lists, strings and numbers.',
    '用文本表示对象、列表、字符串和数字等数据的格式。',
  ],
  [
    'latency',
    '延迟',
    'latencia',
    'The delay between an action and its effect.',
    '从发起操作到看到效果所经历的等待时间。',
  ],
  [
    'machine learning',
    '机器学习',
    'aprendizaje automático',
    'Methods that use examples to learn patterns and make predictions.',
    '利用样本学习规律并做出预测的方法。',
  ],
  [
    'Markdown',
    'Markdown 标记语言',
    'lenguaje de marcado Markdown',
    'A way to mark headings, links and other formatting with plain text.',
    '用纯文本符号标记标题、链接等格式的方法。',
  ],
  [
    'metadata',
    '元数据',
    'metadatos',
    'Data describing another resource, such as its title, author or date.',
    '描述其他资源的数据，如标题、作者和日期。',
  ],
  [
    'open source|open-source',
    '开源',
    'código abierto',
    'Software distributed with a license that permits inspection, modification and redistribution.',
    '通过许可证允许查看、修改和再分发源代码的软件。',
  ],
  [
    'peer review',
    '同行评议',
    'revisión por pares',
    'Evaluation of a work by others with expertise in the same field.',
    '由同领域专家对作品进行评价的过程。',
  ],
  [
    'primary source',
    '一手资料',
    'fuente primaria',
    'An original record, dataset or firsthand account of the subject.',
    '与研究对象直接相关的原始记录、数据或亲历者叙述。',
  ],
  [
    'privacy',
    '隐私',
    'privacidad',
    'A person’s ability to control access to information about them.',
    '个人掌握与自己有关的信息由谁接触的权利。',
  ],
  [
    'research',
    '研究',
    'investigación',
    'A systematic investigation designed to answer a question.',
    '为回答某个问题而进行的系统性调查。',
  ],
  [
    'residue',
    '残留物',
    'residuo',
    'Something left behind when the rest has been removed.',
    '其他部分被移走后剩下的东西。',
  ],
  [
    'timestamp',
    '时间戳',
    'marca de tiempo',
    'A value recording the time when something happened.',
    '记录某件事发生时刻的数值。',
  ],
  [
    'URL|Uniform Resource Locator',
    '统一资源定位符',
    'localizador uniforme de recursos',
    'An address that identifies where a resource can be accessed.',
    '指明可以在哪里访问某项资源的地址。',
  ],
  [
    'world',
    '世界',
    'mundo',
    'The Earth and the people and things on it.',
    '地球以及生活在其中的人和万物。',
  ],
]

type Match = { term: GlossaryTerm; language: 'en' | 'es' | 'zh' }

export function glossaryEntry(text: string): Match | undefined {
  if (text.length > 100) return
  const value = text
    .trim()
    .normalize('NFC')
    .replace(/^[¡¿]+|[.!?。！？]+$/gu, '')
    .replace(/\s+/gu, ' ')
    .toLowerCase()
  for (const term of terms) {
    const [english, chinese, spanish] = term
    if (english.toLowerCase().split('|').includes(value)) return { term, language: 'en' }
    if (chinese.toLowerCase() === value) return { term, language: 'zh' }
    if (spanish.toLowerCase() === value) return { term, language: 'es' }
  }
}

export function glossaryTranslation(match: Match, target: string): string | undefined {
  const [name, zh, es] = match.term
  if (target === 'en') return name.split('|')[0]
  if (target === 'zh') return zh
  if (target === 'es') return es
}

/** Identify up to two distinct terms inside a passage, preferring full phrases over their parts. */
export function matchingTerms(text: string): GlossaryTerm[] {
  const sample = text.slice(0, 8000).normalize('NFC').toLowerCase().replace(/\s+/gu, ' ')
  const hits: { start: number; end: number; term: GlossaryTerm }[] = []
  const embedded = (c: string) => /[\p{Script=Latin}\p{Number}]/u.test(c)
  for (const term of terms) {
    const [name, zh, es] = term
    // Common standalone words are too ambiguous for an unsolicited definition.
    if (/^(?:hello|world|attention|residue|focus|research|evidence)$/u.test(name)) continue
    for (const phrase of [...name.split('|'), zh, es]) {
      const key = phrase.toLowerCase()
      const han = /\p{Script=Han}/u.test(key)
      let start = sample.indexOf(key)
      while (start !== -1) {
        const end = start + key.length
        if (han || (!embedded(sample[start - 1] ?? '') && !embedded(sample[end] ?? ''))) {
          hits.push({ start, end, term })
          break
        }
        start = sample.indexOf(key, end)
      }
    }
  }
  const matches: GlossaryTerm[] = []
  let through = 0
  for (const hit of hits.toSorted((a, b) => a.start - b.start || b.end - a.end)) {
    if (hit.start < through || matches.includes(hit.term)) continue
    matches.push(hit.term)
    through = hit.end
    if (matches.length === 2) break
  }
  return matches
}
