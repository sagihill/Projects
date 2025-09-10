import { client } from "./k8s-client";

const nanoCoresInMillicore = 1000;

export class MetricsCollector {
    constructor() {
        console.log('MetricCollector initialized');
    }

    /** Collects CPU utilization fraction of a pod
     * 
     * @param namespace 
     * @param podName 
     * @returns 
     */
    private async collectPodCPUtilization(namespace: string, podName: string): Promise<number> {
        try {
            const pod = await client.getPod(namespace, podName);
            const metrics = await client.getPodMetrics(namespace, podName);
            const cpu = metrics.containers[0].usage.cpu;
            const limit = pod.spec.containers[0].resources.limits.cpu;
            const parsedCpuUsage = parseInt(cpu.substring(0, cpu.length - 1));
            const parsedCpuLimit = parseInt(limit.substring(0, limit.length - 1));
            const utilizaton = parsedCpuUsage / (nanoCoresInMillicore * parsedCpuLimit);
            return utilizaton;
        } catch (error) {
            console.log('Error while collecting pod CPU utilization', error);
            return -1;
        }
    }

    /** Collects average cpu usage over a deployment
     * 
     * @param deployment 
     * @param namespace 
     * @returns 
     */
    public async collectDeploymentAverageCPU(deployment: string, namespace: string): Promise<number | undefined> {
        try {
            const pods = await client.getPods(namespace);
            const podsInDeployment = pods.filter(pod => pod.metadata.name.startsWith(deployment));
            const cpuUsages = await Promise.all(podsInDeployment.map(pod => this.collectPodCPUtilization(namespace, pod.metadata.name)));
            if (cpuUsages.some(cpuUsage => cpuUsage === -1)) {
                return;
            }
            const totalCpuUsage = cpuUsages.reduce((acc, cpuUsage) => acc + cpuUsage, 0);
            const averageCpuUsage = totalCpuUsage / podsInDeployment.length;
            return averageCpuUsage;
        } catch (error) {
            console.log('Error while collecting deployment average CPU', error);
        }
    }
}