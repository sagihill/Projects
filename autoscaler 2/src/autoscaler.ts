import { client } from "./k8s-client";
import { addPolicy, getPolicy, Policy } from "./policies";
import { MetricsCollector } from "./metrics-collector";

interface DeploymentState {
    currentAverageCPU: number;
    lastScaleTimestamp: number;
    secondsAboveThreshold: number;
    secondsBelowThreshold: number;
    currentReplicasCount: number;
    interval?: NodeJS.Timeout;
}

interface AutoScalerOptions {
    collectionIntervalMS: number;
}

type GetDeploymentsResponse = (DeploymentState & { policy: Policy})[];

interface IAutoScaler {
    startAutoScaler(): Promise<void>;
    addNewPolicy(policy: Policy): void;
    getDeployments(): GetDeploymentsResponse;
}


export class AutoScaler implements IAutoScaler {
    private deployments: Record<string, DeploymentState> = {};
    private metricsCollecter: MetricsCollector;
    private interval?: NodeJS.Timeout;
    constructor(private readonly options: AutoScalerOptions) {
        this.metricsCollecter = new MetricsCollector();
    }

    public async startAutoScaler(): Promise<void> {
        console.log('AutoScaler is starting'); // Info level
        await this.initiateDeplymentsState();
        this.interval = await this.monitorDeployments();
    }

    private async initiateDeplymentsState() {
        try {
            const namespaces = await client.getNamespaces();
            for (const namespace of namespaces) {
                const deployments = await client.getDeployments(namespace.metadata.name);
                for (const deployment of deployments) {
                    this.deployments[`${namespace.metadata.name}/${deployment.metadata.name}`] = {
                        currentAverageCPU: 0,
                        secondsAboveThreshold: 0,
                        secondsBelowThreshold: 0,
                        lastScaleTimestamp: 0,
                        currentReplicasCount: deployment.spec.replicas,
                    };
                }
            }
        } catch (error) {
            console.log('Error while initiating autoscaler', error); // Error level
        }
       
    }

    private async monitorDeployments(): Promise<NodeJS.Timeout> {
        try {
            const interval = setInterval(async () => {
                for (const [key, deploymentState] of Object.entries(this.deployments)) {
                    const [namespace, deployment] = key.split('/');
                    console.log(`Monitoring ${namespace}/${deployment}`); // Info level 
                    const policy = getPolicy(namespace, deployment);
                    if (!policy) {
                        // console.log(`Policy not found for ${namespace}/${deployment}`); // Warning level
                        continue;
                    }
                    // Stablization period check
                    if (Date.now() - deploymentState.lastScaleTimestamp < policy.stabilizationPeriodSeconds * 1000) {
                        console.log(`Stabilization period for ${namespace}/${deployment}`); // Info level
                        continue;
                    }

                    // Collect average CPU
                    const averageCPU = await this.metricsCollecter.collectDeploymentAverageCPU(deployment, namespace);

                    console.log(`Average CPU for ${namespace}/${deployment}: ${averageCPU}`); // Info level

                    // Check if the average CPU is above or below the threshold and update counters
                    if (averageCPU > policy.scaleUp.cpuPercentage) {
                        deploymentState.secondsAboveThreshold += 1;
                        deploymentState.secondsBelowThreshold = 0;
                    } else if (averageCPU < policy.scaleDown.cpuPercentage) {
                        deploymentState.secondsBelowThreshold += policy.scaleDown.periodSeconds;
                        deploymentState.secondsAboveThreshold = 0;
                    } else {
                        deploymentState.secondsAboveThreshold = 0;
                        deploymentState.secondsBelowThreshold = 0;
                    }

                    // Check if scale up/down is needed
                    if (deploymentState.secondsAboveThreshold >= policy.scaleUp.periodSeconds) {
                        if (deploymentState.currentReplicasCount < policy.maxReplicas) {
                            console.log(`Scaling up ${namespace}/${deployment}`); // Info level
                            await client.scaleDeployment(namespace, deployment, deploymentState.currentReplicasCount + 1);
                            deploymentState.currentReplicasCount++;
                            deploymentState.lastScaleTimestamp = Date.now();
                            deploymentState.secondsAboveThreshold = 0;
                            deploymentState.secondsBelowThreshold = 0;
                        }
                    } else if (deploymentState.secondsBelowThreshold >= policy.scaleDown.periodSeconds) {
                        if (deploymentState.currentReplicasCount > policy.minReplicas) {
                            console.log(`Scaling down ${namespace}/${deployment}`); // Info level
                            await client.scaleDeployment(namespace, deployment, deploymentState.currentReplicasCount - 1);
                            deploymentState.currentReplicasCount--;
                            deploymentState.lastScaleTimestamp = Date.now();
                            deploymentState.secondsAboveThreshold = 0;
                            deploymentState.secondsBelowThreshold = 0;
                        }
                    }
                }
    
            }, this.options.collectionIntervalMS);
            return interval;
            
        } catch (error) {
            console.log('Error while monitoring deployments', error); // Error level
        }
    }

    stopAutoScaler(): void {
        // If all deployments are in stablization period we can stop the autoscaler
        // Spin in back up for the closest stablization period end
        if (this.interval) {
            clearInterval(this.interval);
        }
    }

    public addNewPolicy(policy: Policy): void {
        try {
            addPolicy(policy);
        } catch (error) {
            
        }
    }

    // This is not efficient, probably can update deployment policy on policy changes on the deployment object
    public getDeployments(): GetDeploymentsResponse {
        const deployemnts =  Object.values(this.deployments);
        return deployemnts.map(deployment => {
            const [namespace, deployemnt] = Object.keys(this.deployments).find(key => this.deployments[key] === deployment)!.split('/');
            const policy = getPolicy(namespace, deployemnt);
            return {
                ...deployment,
                policy: policy!
            };
        });
    }
}

