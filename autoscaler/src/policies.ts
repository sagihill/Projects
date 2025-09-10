export interface Policy {
    deployment: {
        name: string,
        namespace: string,
    },
    minReplicas: number,
    maxReplicas: number,
    stabilizationPeriodSeconds: number,
    scaleUp: {
        cpuPercentage: number,
        periodSeconds: number,
    },
    scaleDown: {
        cpuPercentage: number,
        periodSeconds: number,
    }
}

export const policiesData = [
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

export function getPolicy(namespace: string, deployemnt: string): Policy | undefined {
    if (!namespace || !deployemnt) {
        console.log('Invalid namespace or deployment name');
        return;
    }
    return policiesData.find(policy => policy.deployment.name === deployemnt && policy.deployment.namespace === namespace);
}


export function addPolicy(policy: Policy): void {
    const existingPolicy = getPolicy(policy.deployment.namespace, policy.deployment.name);
    if (existingPolicy) {
        console.log('Policy already exists');
        // should be replaced
        return;
    } else {
        policiesData.push(policy);
    }
}
