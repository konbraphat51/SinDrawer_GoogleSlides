// Popup entry point: mounts the Vue application with the bridge matching the runtime.
import { createApp } from "vue"
import App from "./App.vue"
import { createBridge } from "./Services/BridgeExtension"
import "./Styles/Global.css"

createApp(App, { bridge: createBridge() }).mount("#app")
