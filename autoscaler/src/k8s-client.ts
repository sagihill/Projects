const baseUrl = 'http://localhost:8080';

export interface Namespace {
    metadata: {
        name: string;
    }
}

export interface Deployment {
    metadata: {
        name: string;
    }
    spec: {
        replicas: number;
        template: {
            spec: {
                containers: PodContainer[]
            }
        }
    }
}

interface PodContainer {
    name: string;
    resources: {
        limits: {
            cpu: string;
        }
    }
}

export interface Pod {
    metadata: {
        name: string;
    }
    spec: {
        containers: PodContainer[]
    }
}

interface MetricContainer {
    name: string;
    usage: {
        cpu: string;
    }
}

export interface PodMetric {
    metadata: {
        name: string;
    }
    containers: MetricContainer[]
}

const getNamespaces = async (): Promise<Namespace[]> => {
    try {
        const response = await fetch(`${baseUrl}/api/v1/namespaces`);
        const parsedResponse = await response.json();
        return parsedResponse.items;
    } catch (error) {
        console.log('Error while fetching namespaces', error);
        return [];
    }
};

const getDeployments = async (namespace: string): Promise<Deployment[]> => {
    try {
        const response = await fetch(`${baseUrl}/apis/apps/v1/namespaces/${namespace}/deployments`);
        const parsedResponse = await response.json();
        return parsedResponse.items;
    } catch (error) {
        console.log('Error while fetching deployments', error);
        return [];
    }
}

const getDeployment = async (namespace: string, deployment: string): Promise<Deployment> => {
    try {
        const response = await fetch(`${baseUrl}/apis/apps/v1/namespaces/${namespace}/deployments/${deployment}`);
        const parsedResponse = await response.json();
        return parsedResponse.items;
    } catch (error) {
        console.log('Error while fetching deployment', error);
        return;
    }
}

const getPods = async (namespace: string): Promise<Pod[]> => {
    try {
        const response = await fetch(`${baseUrl}/api/v1/namespaces/${namespace}/pods`);
        const parsedResponse = await response.json();
        return parsedResponse.items;
    } catch (error) {
        console.log('Error while fetching pods', error);
    }
}

const getPod = async (namespace: string, pod: string): Promise<Pod> => {
    try {
        const response = await fetch(`${baseUrl}/api/v1/namespaces/${namespace}/pods/${pod}`);
        return await response.json();
    } catch (error) {
        console.log('Error while fetching pod', error);

    }
}

const getPodMetrics = async (namespace: string, pod: string): Promise<PodMetric> => {
    try {
        const response = await fetch(`${baseUrl}/apis/metrics.k8s.io/v1beta1/namespaces/${namespace}/pods/${pod}`);
        const parsedResponse = await response.json();
        return parsedResponse;
    } catch (error) {
        console.log('Error while fetching pod metrics', error);
    }
}

const scaleDeployment = async (namespace: string, deployment: string, replicas: number): Promise<any> => {
    try {
        const response = await fetch(`${baseUrl}/apis/apps/v1/namespaces/${namespace}/deployments/${deployment}/scale`, {
            method: 'PUT',
            body: JSON.stringify({
                spec: {
                    replicas,
                },
            }),
        });
        return await response.json();
    } catch (error) {
        console.log('Error while scaling deployment', error);

    }
}

export const client = {
    getNamespaces,
    getDeployments,
    getDeployment,
    getPods,
    getPod,
    getPodMetrics,
    scaleDeployment,
}