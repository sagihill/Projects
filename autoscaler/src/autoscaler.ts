import { client } from "./k8s-client";
import { addPolicy, getPolicy, Policy } from "./policies";
import { MetricsCollector } from "./metrics-collector";

interface DeploymentState {
    currentAverageCPU: number;
    CPUUtilizationLimit: number;
    lastScaleTimestamp: number;
    secondsAboveThreshold: number;
    secondsBelowThreshold: number;
    currentReplicasCount: number;
    interval?: NodeJS.Timeout;
}

interface AutoScalerOptions {
    collectionIntervalMS: number;
}

type GetDeploymentsResponse = (DeploymentState & { policy: Policy })[];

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
        await this.monitorDeployments();
    }

    private async initiateDeplymentsState() {
        try {
            const namespaces = await client.getNamespaces();
            for (const namespace of namespaces) {
                const deployments = await client.getDeployments(namespace.metadata.name);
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
        } catch (error) {
            console.log('Error while initiating autoscaler', error); // Error level
        }

    }

    private async monitorDeployment(namespace: string, deployment): Promise<void> {
        const interval = setInterval(async () => {
            const state = this.deployments[`${namespace}/${deployment}`];
            const policy = getPolicy(namespace, deployment);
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
            const averageCPU = await this.metricsCollecter.collectDeploymentAverageCPU(deployment, namespace);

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
            } else if (percentage < policy.scaleDown.cpuPercentage) {
                state.secondsBelowThreshold += 1;
                state.secondsAboveThreshold = 0;
            } else {
                state.secondsAboveThreshold = 0;
                state.secondsBelowThreshold = 0;
            }

            // Check if scale up/down is needed
            if (this.shouldScaleUp(state, policy)) {
                console.log(`Should scale up ${namespace}/${deployment}`); // Info level
                await this.scaleDeployment(namespace, deployment, state, state.currentReplicasCount + 1, policy);
            } else if (this.shouldScaleDown(state, policy)) {
                console.log(`Should scale down ${namespace}/${deployment}`); // Info level
                await this.scaleDeployment(namespace, deployment, state, state.currentReplicasCount - 1, policy);
            }
        }, this.options.collectionIntervalMS)
        this.deployments[`${namespace}/${deployment}`].interval = interval;
    }

    private shouldScaleUp(state: DeploymentState, policy: Policy): boolean {
        return state.secondsAboveThreshold >= policy.scaleUp.periodSeconds && state.currentReplicasCount < policy.maxReplicas;
    }

    private shouldScaleDown(state: DeploymentState, policy: Policy): boolean {
        return state.secondsBelowThreshold >= policy.scaleDown.periodSeconds && state.currentReplicasCount > policy.minReplicas;
    }

    private async scaleDeployment(namespace: string, deployment: string, state: DeploymentState, replicas: number, policy: Policy): Promise<void> {
        console.log(`Scaling ${namespace}/${deployment} to ${replicas}`); // Info
        await client.scaleDeployment(namespace, deployment, replicas);
        state.lastScaleTimestamp = Date.now();
        state.secondsAboveThreshold = 0;
        state.secondsBelowThreshold = 0;
        state.currentReplicasCount = replicas;
        await this.deloymentMonitorSleep(namespace, deployment, policy.stabilizationPeriodSeconds * 1000);
    }

    private async monitorDeployments(): Promise<void> {
        try {
            for (const key of Object.keys(this.deployments)) {
                const [namespace, deployment] = key.split('/');
                this.monitorDeployment(namespace, deployment);
            };

        } catch (error) {
            console.log('Error while monitoring deployments', error); // Error level
        }
    }

    deloymentMonitorSleep(namespace: string, deployemnt: string, timeout: number): void {
        console.log(`Sleeping for ${timeout}ms for ${namespace}/${deployemnt}`); // Info level
        const state = this.deployments[`${namespace}/${deployemnt}`]
        if (state && state.interval) {
            clearInterval(state.interval)
            setTimeout(() => {
                this.monitorDeployment(namespace, deployemnt)
            }, timeout)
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
        const deployemnts = Object.values(this.deployments);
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

