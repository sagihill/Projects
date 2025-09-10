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
exports.AutoScaler = void 0;
const k8s_client_1 = require("./k8s-client");
const policies_1 = require("./policies");
const metrics_collector_1 = require("./metrics-collector");
class AutoScaler {
    constructor(options) {
        this.options = options;
        this.deployments = {};
        this.metricsCollecter = new metrics_collector_1.MetricsCollector();
    }
    startAutoScaler() {
        return __awaiter(this, void 0, void 0, function* () {
            console.log('AutoScaler is starting'); // Info level
            yield this.initiateDeplymentsState();
            yield this.monitorDeployments();
        });
    }
    initiateDeplymentsState() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const namespaces = yield k8s_client_1.client.getNamespaces();
                for (const namespace of namespaces) {
                    const deployments = yield k8s_client_1.client.getDeployments(namespace.metadata.name);
                    for (const deployment of deployments) {
                        const limit = deployment.spec.template.spec.containers[0].resources.limits.cpu;
                        this.deployments[`${namespace.metadata.name}/${deployment.metadata.name}`] = {
                            currentAverageCPU: 0,
                            CPUUtilizationLimit: parseInt(limit.substring(0, limit.length - 1)),
                            secondsAboveThreshold: 0,
                            secondsBelowThreshold: 0,
                            lastScaleTimestamp: 0,
                            currentReplicasCount: deployment.spec.replicas,
                        };
                    }
                }
            }
            catch (error) {
                console.log('Error while initiating autoscaler', error); // Error level
            }
        });
    }
    monitorDeployment(namespace, deployment) {
        return __awaiter(this, void 0, void 0, function* () {
            const interval = setInterval(() => __awaiter(this, void 0, void 0, function* () {
                const state = this.deployments[`${namespace}/${deployment}`];
                const policy = (0, policies_1.getPolicy)(namespace, deployment);
                if (!policy) {
                    // console.log(`Policy not found for ${namespace}/${deployment}`); // Warning level
                    return;
                }
                console.log(`Monitoring ${namespace}/${deployment}`); // Info level 
                // Stablization period check
                if (Date.now() - state.lastScaleTimestamp < policy.stabilizationPeriodSeconds * 1000) {
                    console.log(`Stabilization period for ${namespace}/${deployment}`); // Info level
                    return;
                }
                // Collect average CPU
                const averageCPU = yield this.metricsCollecter.collectDeploymentAverageCPU(deployment, namespace);
                if (averageCPU === undefined) {
                    console.log(`Error while collecting average CPU for ${namespace}/${deployment}`); // Error level
                    return;
                }
                state.currentAverageCPU = averageCPU;
                console.log(`Average CPU for ${namespace}/${deployment}: ${averageCPU}`); // Info level
                const percentage = averageCPU / state.CPUUtilizationLimit * 100;
                console.log(`CPU percentage for ${namespace}/${deployment}: ${percentage}%`); // Info level
                // Check if the average CPU is above or below the threshold and update counters
                if (percentage > policy.scaleUp.cpuPercentage) {
                    state.secondsAboveThreshold += 1;
                    state.secondsBelowThreshold = 0;
                }
                else if (percentage < policy.scaleDown.cpuPercentage) {
                    state.secondsBelowThreshold += 1;
                    state.secondsAboveThreshold = 0;
                }
                else {
                    state.secondsAboveThreshold = 0;
                    state.secondsBelowThreshold = 0;
                }
                // Check if scale up/down is needed
                if (this.shouldScaleUp(state, policy)) {
                    console.log(`Should scale up ${namespace}/${deployment}`); // Info level
                    yield this.scaleDeployment(namespace, deployment, state, state.currentReplicasCount + 1, policy);
                }
                else if (this.shouldScaleDown(state, policy)) {
                    console.log(`Should scale down ${namespace}/${deployment}`); // Info level
                    yield this.scaleDeployment(namespace, deployment, state, state.currentReplicasCount - 1, policy);
                }
            }), this.options.collectionIntervalMS);
            this.deployments[`${namespace}/${deployment}`].interval = interval;
        });
    }
    shouldScaleUp(state, policy) {
        return state.secondsAboveThreshold >= policy.scaleUp.periodSeconds && state.currentReplicasCount < policy.maxReplicas;
    }
    shouldScaleDown(state, policy) {
        return state.secondsBelowThreshold >= policy.scaleDown.periodSeconds && state.currentReplicasCount > policy.minReplicas;
    }
    scaleDeployment(namespace, deployment, state, replicas, policy) {
        return __awaiter(this, void 0, void 0, function* () {
            console.log(`Scaling ${namespace}/${deployment} to ${replicas}`); // Info
            yield k8s_client_1.client.scaleDeployment(namespace, deployment, replicas);
            state.lastScaleTimestamp = Date.now();
            state.secondsAboveThreshold = 0;
            state.secondsBelowThreshold = 0;
            state.currentReplicasCount = replicas;
            yield this.deloymentMonitorSleep(namespace, deployment, policy.stabilizationPeriodSeconds * 1000);
        });
    }
    monitorDeployments() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                for (const key of Object.keys(this.deployments)) {
                    const [namespace, deployment] = key.split('/');
                    this.monitorDeployment(namespace, deployment);
                }
                ;
            }
            catch (error) {
                console.log('Error while monitoring deployments', error); // Error level
            }
        });
    }
    deloymentMonitorSleep(namespace, deployemnt, timeout) {
        console.log(`Sleeping for ${timeout}ms for ${namespace}/${deployemnt}`); // Info level
        const state = this.deployments[`${namespace}/${deployemnt}`];
        if (state && state.interval) {
            clearInterval(state.interval);
            setTimeout(() => {
                this.monitorDeployment(namespace, deployemnt);
            }, timeout);
        }
    }
    addNewPolicy(policy) {
        try {
            (0, policies_1.addPolicy)(policy);
        }
        catch (error) {
        }
    }
    // This is not efficient, probably can update deployment policy on policy changes on the deployment object
    getDeployments() {
        const deployemnts = Object.values(this.deployments);
        return deployemnts.map(deployment => {
            const [namespace, deployemnt] = Object.keys(this.deployments).find(key => this.deployments[key] === deployment).split('/');
            const policy = (0, policies_1.getPolicy)(namespace, deployemnt);
            return Object.assign(Object.assign({}, deployment), { policy: policy });
        });
    }
}
exports.AutoScaler = AutoScaler;
//# sourceMappingURL=autoscaler.js.map