"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.policiesData = void 0;
exports.getPolicy = getPolicy;
exports.addPolicy = addPolicy;
exports.policiesData = [
    {
        "deployment": {
            "name": "coredns",
            "namespace": "kube-system",
        },
        "minReplicas": 1,
        "maxReplicas": 50,
        "stabilizationPeriodSeconds": 10,
        "scaleUp": {
            "cpuPercentage": 80,
            "periodSeconds": 10,
        },
        "scaleDown": {
            "cpuPercentage": 40,
            "periodSeconds": 20,
        }
    }
];
function getPolicy(namespace, deployemnt) {
    if (!namespace || !deployemnt) {
        console.log('Invalid namespace or deployment name');
        return;
    }
    return exports.policiesData.find(policy => policy.deployment.name === deployemnt && policy.deployment.namespace === namespace);
}
function addPolicy(policy) {
    const existingPolicy = getPolicy(policy.deployment.namespace, policy.deployment.name);
    if (existingPolicy) {
        console.log('Policy already exists');
        // should be replaced
        return;
    }
    else {
        exports.policiesData.push(policy);
    }
}
//# sourceMappingURL=policies.js.map