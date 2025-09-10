"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.app = exports.autoScalerInstance = void 0;
const autoscaler_1 = require("./autoscaler");
const express_1 = __importStar(require("express"));
const cors_1 = __importDefault(require("cors"));
exports.autoScalerInstance = new autoscaler_1.AutoScaler({ collectionIntervalMS: 1000 });
void exports.autoScalerInstance.startAutoScaler();
const autoScalerRouter = (0, express_1.Router)();
autoScalerRouter.get('/deployments', exports.autoScalerInstance.getDeployments);
autoScalerRouter.post('/policies', exports.autoScalerInstance.addNewPolicy);
exports.app = (0, express_1.default)();
const PORT = 5000;
exports.app.use((0, cors_1.default)());
exports.app.use(express_1.default.json());
exports.app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
exports.app.use("/", autoScalerRouter);
//# sourceMappingURL=server.js.map