import { registerPwa } from "./pwa.js";
registerPwa();
import { mount } from './app.js';
void mount(document.getElementById('app')).catch(e => { document.getElementById('app').textContent = 'Khûbe : ' + String(e); });
//# sourceMappingURL=main.js.map