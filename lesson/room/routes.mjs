import { dd365Files } from '../../lib/i18n.ts'

export const design = {
  main: {
    head: '#app > header.mast',
    guide: 'a:help',
    nav: ['a:challenge', 'a:outputs'],
    demo: '.demoLaunch',
    undo: 'a:undo',
    files: [
      {
        action: 'a:outputs',
        caption: dd365Files.main_primary_1,
      },
    ],
  },
}
