import { button as btn, svg, esc, sheet } from './ui.js'
import { modeNames } from './lessons.js'
import { baths, showT, note } from './thermal.js'
import { thermalSource } from './library.js'
import { items } from './graph.js'

import { chemicalNote, notebook, bindNotes } from './evidence.js'
const reference = [
  [
    '香港教育局 · 化學課程及評估指引',
    'https://www.edb.gov.hk/attachment/tc/curriculum-development/kla/science-edu/Chem_C_and_A_Guide_updated_Chi_22082018.pdf#page=63',
  ],
  [
    '香港教育局 · 補充說明 Topic XI',
    'https://www.edb.gov.hk/attachment/en/curriculum-development/kla/science-edu/ref-and-resources/Supplementory_note_for_Chem_20180818_Eng.pdf#page=44',
  ],
  [
    'Royal Society of Chemistry · Teaching isomerism',
    'https://edu.rsc.org/cpd/teaching-isomerism-at-post-16/4020424.article',
  ],
  ['IUPAC · Constitutional isomerism', 'https://goldbook.iupac.org/terms/view/C01285'],
  ['IUPAC · Enantiomer', 'https://old.goldbook.iupac.org/html/E/E02069.html'],
  ['OpenStax · Naming alkanes', 'https://openstax.org/books/organic-chemistry/pages/3-4-naming-alkanes'],
  [
    'OpenStax · Properties of alkanes',
    'https://openstax.org/books/organic-chemistry/pages/3-5-properties-of-alkanes',
  ],
  ['RDKit · 三維構象計算', 'https://www.rdkit.org/docs/GettingStartedInPython.html'],
  ['NIST Chemistry WebBook · SRD 69', 'https://webbook.nist.gov/chemistry/'],
]
function data(s) {
  const key =
    s.mode === 'heat' ? s.w.bath.key : s.mode === 'build' ? items[s.w.cursor].group : s.w.pair.a.r.group
  const hidden = s.lock && !s.w.revealed
  const dataList = Object.values(baths)
    .sort((a, b) => Number(b.key === key) - Number(a.key === key))
    .map(
      (b) => `<details class="dataset" ${b.key === key ? 'open' : ''}>
 <summary>${b.f}　${b.title} · ${b.rows.length} 款</summary>
 ${b.rows
   .map(
     (
       q,
     ) => `<div class="dataRow"><div><b>${esc(q.name)}</b><small>${esc(q.r.en)} · CAS ${q.cas.slice(0, -3)}-${q.cas.slice(-3, -1)}-${q.cas.slice(-1)}</small></div>
 <div><strong>約 ${showT(q.bp)}</strong><small>近沸點範圍 ±${Math.max(0.5, q.margin)}°C${q.f ? ' · 熔點約 ' + showT(q.mp) + '（±' + q.mf + '°C）' : ''}</small></div>${thermalSource(q)}</div>`,
   )
   .join('')}</details>`,
    )
    .join('')
  sheet(
    '資料與限制',
    `<h3>如何判斷物態？</h3>
 <p>${note} 畫面只模擬純物質，沒有模擬容器、氣液比例、空氣、壓力變化、混合物或反應。粒子的位置、速度和數量只供示意。請勿按畫面進行實物加熱。</p>
 <p>正常沸點取自 NIST Chemistry WebBook。將開爾文溫度減去 273.15，所得攝氏溫度顯示至小數點後一位。比較時使用原始數值。相變點上下各 0.5°C 內標示為「近」相變點。若表列不確定度較大，則採用該範圍。這是課堂辨識用的範圍。只有兩種物質的熔點位於滑桿範圍內。</p>
 ${
   hidden
     ? '<p class="note">完成挑戰或返回探索後，即可逐項查閱數據。</p>'
     : `<h3>9 組物性比較 · 26 項正常沸點</h3><p class="note">選擇分子式展開資料，按 NIST 開啟相應紀錄。甲氧基甲烷採用 Grosse 於 1937 年記錄的 248.25 K，其餘優先採用綜合值。小數位代表換算精度。</p>
 <div class="datasets">${dataList}</div>`
 }
 <h3>怎樣判斷是否同一種結構？</h3>
 <p>建立模型時，只比較非氫原子的元素、連接方式和鍵級，按正常價數補足氫原子。21 組共收錄 121 種開鏈結構，涵蓋烷烴、單烯烴、飽和一元醇與醚、醛與酮、羧酸與酯、一氯代烷。每組只限列明的類別。環狀、帶電及其他分子式相同的化合物不計算在內。</p>
 <p>中文名稱有助理解，英文名稱可供檢索。簡明結構式會省略部分鍵角和連接氫原子的鍵線，圖中編號供對照。建立模型時只顯示一個代表構型。同一種連接方式可有多種空間排列，請使用疊合功能分辨。</p>
 <h3>141 個三維模型</h3>
 <p>RDKit 2025.09.5 以 ETKDGv3 建立候選構象，再以 MMFF94 優化三維座標。模型展示其中一個低能量構象。由於畫面經透視縮放，不能按像素量度鍵長。「原子對照」中的距離和角度直接以儲存的三維座標計算，只代表該構象。調整視角、繞單鍵轉動和改接模型均不代表反應機制。</p>
 <p>立體比較的例子包括含一條可區分順反異構的雙鍵，以及只有一個手性中心的對映異構體。含多個手性中心的結構只展示一個代表模型。疊合以非氫原子為準，只容許旋轉和平移。結論根據收錄的連接方式和構型作出，不能單憑外形或疊合距離判斷。</p>
 <h3>教學範圍及參考資料</h3><p>配合香港高中化學有關有機化合物的模型探究。延伸練習包括醚、R / S 標記及較長的碳鏈。教材由 DD365 自編，未經教育局或考評局審訂。</p>
 <div class="links">${reference.map(([label, url]) => '<a class="sourceLink" href="' + url + '" rel="noopener noreferrer" target="_blank">' + label + svg('ArrowUpRight', 15) + '</a>').join('')}</div>
 <h3>私隱與授權</h3><p>無須登入。所有運算和匯入均在目前分頁完成。網頁不會自動儲存資料，也沒有使用分析工具或 AI 服務。關閉分頁後資料便會清除。只有按下參考連結才會載入外部網站。匯出理由前，請刪去個人資料。</p>
 <p class="note">DD365 2.0 · 原創程式及教材按 MIT 授權。圖示採用 Lucide，QR Code 由 qrcode-generator 產生，封裝採用 fflate。第三方授權見 HTML 內附聲明。連結網站及文獻由原權利人持有。</p>`,
    { cls: 'wide' },
  )
}
const tips = {
  build: [
    [
      '原子對照台',
      '在探索頁按結構式下方的「原子對照」。選兩個非氫原子量度距離，選三個則可量度以第二點為頂點的角。選「找出相同位置」時，須選出所有對應位置。烷烴另設「一氯取代」延伸活動。按碳原子比較不同位置，模型以綠色標示 Cl。',
    ],
    [
      '如何改接分子？',
      '在結構式上拖動一個末端基團，或先按末端，再按綠色位置。編號用來追蹤畫面上的非氫原子。在烯烴組，還可移動雙鍵的位置。',
    ],
    [
      '如何判斷有否重複？',
      '開啟「改接紀錄」，選一步對照原編號與新圖。可從收集冊選取已建立的結構，再嘗試另一個分支。提示會從目前的結構開始尋找最短路徑。',
    ],
    [
      '為甚麼氫原子的數量會改變？',
      '改接後按碳四價、氧二價、氯一價補足氫原子，整個分子的氫原子總數不變。這項活動只用於比較結構，並不代表化學反應。',
    ],
  ],
  compare: [
    ['先看連接方式，再看空間排列', '左右兩個模型可獨立轉動。先作判斷並寫下證據，揭曉後拖動滑桿逐步觀察。'],
    [
      '怎樣觀察疊合過程？',
      '先對齊相應的原子，再將兩個模型移近。未能重合的位置分別以青色（A）和橙色（B）標示。按「逐步查看證據」對照簡明結構式。',
    ],
  ],
  heat: [
    [
      '先預測再驗證',
      '在課堂挑戰中逐一預測各物質的物態。返回探索後，拖動滑桿改變溫度，觀察哪一種物質的物態最先改變。樣本名稱旁附有原始數據連結。',
    ],
    ['調節溫度時有甚麼假設？', '比較各種純物質在 1 標準大氣壓下的穩定狀態。接近相變點時會另加標示。粒子圖只供示意。'],
  ],
}
function help(s) {
  const steps = tips[s.mode]
  bindNotes(
    sheet(
      '研究與用法 · ' + modeNames[s.mode],
      notebook(
        chemicalNote,
        steps.map(([title, p]) => '<h3>' + title + '</h3><p>' + p + '</p>').join('') +
          `<h3>旋轉和縮放</h3><p>在模型上拖動可調整角度。建立及疊合模型時，用兩指開合即可縮放。使用鍵盤時，先選取三維模型，再使用方向鍵、加減鍵和 Home。按住 Shift 並按方向鍵可轉動 B。按 Tab 移至結構式，再按 Enter 選取原子。</p>
 <h3>放大示範</h3><p>按右上角的放大圖示或 F 鍵，在電子黑板上轉動模型、對照原子和調節溫度。按「畫筆」圈出位置，按「繼續操作」恢復操作。筆跡只顯示在目前畫面，更改螢幕大小或退出時會清除。按 Esc 返回。</p>
 <h3>課堂上如何使用？</h3><p>全班使用同一份網頁。教師選「課堂挑戰」投影，學生輸入題號。完成後選「匯出」，儲存 JSON 檔案，經學校慣用的平台交回。教師可在「課堂挑戰」一次匯入多份檔案查看。題號只會重現相同的起點，不會同步個人答案。</p>
 <p class="note">離開前請匯出紀錄。學生可以先預測再驗證，並自行返回探索。挑戰適合課堂討論和形成性評估。</p>`,
      ),
      {
        cls: 'notebook',
        foot:
          (s.mode === 'build' ? btn('scope', '收集範圍', 'Info', 'light') : '') +
          btn('data', '資料與限制', 'BookOpen', 'light'),
      },
    ),
  )
}
export const info = ({ s }) => ({ help: () => help(s), data: () => data(s) })
