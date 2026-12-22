// Теми всієї апки разом із редактором. Самі кольори у style.css, розділ «теми».
export const THEMES = [['teal', 'Бірюзова'], ['dark', 'Темна'], ['navy', 'Темно-синя'], ['ochre', 'Темно-жовта'], ['red', 'Темно-червона'], ['violet', 'Темно-фіолетова'], ['black', 'Чорна'], ['light', 'Світла']];
export function applyTheme(id) {
  const root = document.documentElement; root.dataset.theme = THEMES.some(t => t[0] === id) ? id : 'teal';
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(root).getPropertyValue('--bg').trim();
}
/** Кожна кнопка показує свою тему шматочком редактора: атрибут data-theme фарбує й окремий елемент. */
export const themePicker = now => `<div class="themes">${THEMES.map(([id, name]) => `<button data-theme="${id}" aria-pressed="${id === (now || 'teal')}"><span class="sw" aria-hidden="true"><span><i class="k">int</i> hp = <i class="n">100</i>;<br><i class="k">string</i> s = <i class="s">"Мур"</i>;<br><i class="c">// ще рядок</i></span></span><b>${name}</b></button>`).join('')}</div>`;
