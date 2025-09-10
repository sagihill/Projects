"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MetricsCollector = void 0;
const k8s_client_1 = require("./k8s-client");
const nanoCoresInMillicore = 1000;
class MetricsCollector {
    constructor() {
        console.log('MetricCollector initialized');
    }
    /** Collects CPU utilization fraction of a pod
     *
     * @param namespace
     * @param podName
     * @returns
     */
    collectPodCPUtilization(namespace, podName) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const pod = yield k8s_client_1.client.getPod(namespace, podName);
                const metrics = yield k8s_client_1.client.getPodMetrics(namespace, podName);
                const cpu = metrics.containers[0].usage.cpu;
                const limit = pod.spec.containers[0].resources.limits.cpu;
                const parsedCpuUsage = parseInt(cpu.substring(0, cpu.length - 1));
                const parsedCpuLimit = parseInt(limit.substring(0, limit.length - 1));
                const utilizaton = parsedCpuUsage / (nanoCoresInMillicore * parsedCpuLimit);
                return utilizaton;
            }
            catch (error) {
                console.log('Error while collecting pod CPU utilization', error);
                return -1;
            }
        });
    }
    /** Collects average cpu usage over a deployment
     *
     * @param deployment
     * @param namespace
     * @returns
     */
    collectDeploymentAverageCPU(deployment, namespace) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const pods = yield k8s_client_1.client.getPods(namespace);
                const podsInDeployment = pods.filter(pod => pod.metadata.name.startsWith(deployment));
                const cpuUsages = yield Promise.all(podsInDeployment.map(pod => this.collectPodCPUtilization(namespace, pod.metadata.name)));
                if (cpuUsages.some(cpuUsage => cpuUsage === -1)) {
                    return;
                }
                const totalCpuUsage = cpuUsages.reduce((acc, cpuUsage) => acc + cpuUsage, 0);
                const averageCpuUsage = totalCpuUsage / podsInDeployment.length;
                return averageCpuUsage;
            }
            catch (error) {
                console.log('Error while collecting deployment average CPU', error);
            }
        });
    }
}
exports.MetricsCollector = MetricsCollector;
//# sourceMappingURL=metrics-collector.js.map