// Sidebar entry point: mounts the shared SinDrawer UI wired to the Apps Script server.
import { createApp } from "vue"
import urlLogo from "../../../Public/Icons/Icon32.png?inline"
import App from "../../Popup/App.vue"
import { RendererImageOffscreen } from "../../Shared/RendererImageOffscreen"
import { BridgeAppsScript } from "./BridgeAppsScript"
import { createCallerGoogleScript } from "./CallerServer"
import "../../Popup/Styles/Global.css"
import "./Sidebar.css"

const bridge = new BridgeAppsScript(createCallerGoogleScript(), new RendererImageOffscreen())
createApp(App, { bridge, urlLogo }).mount("#app")
