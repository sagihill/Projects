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
exports.client = void 0;
const baseUrl = 'http://localhost:8080';
const getNamespaces = () => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const response = yield fetch(`${baseUrl}/api/v1/namespaces`);
        const parsedResponse = yield response.json();
        return parsedResponse.items;
    }
    catch (error) {
        console.log('Error while fetching namespaces', error);
        return [];
    }
});
const getDeployments = (namespace) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const response = yield fetch(`${baseUrl}/apis/apps/v1/namespaces/${namespace}/deployments`);
        const parsedResponse = yield response.json();
        return parsedResponse.items;
    }
    catch (error) {
        console.log('Error while fetching deployments', error);
        return [];
    }
});
const getDeployment = (namespace, deployment) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const response = yield fetch(`${baseUrl}/apis/apps/v1/namespaces/${namespace}/deployments/${deployment}`);
        const parsedResponse = yield response.json();
        return parsedResponse.items;
    }
    catch (error) {
        console.log('Error while fetching deployment', error);
        return;
    }
});
const getPods = (namespace) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const response = yield fetch(`${baseUrl}/api/v1/namespaces/${namespace}/pods`);
        const parsedResponse = yield response.json();
        return parsedResponse.items;
    }
    catch (error) {
        console.log('Error while fetching pods', error);
    }
});
const getPod = (namespace, pod) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const response = yield fetch(`${baseUrl}/api/v1/namespaces/${namespace}/pods/${pod}`);
        return yield response.json();
    }
    catch (error) {
        console.log('Error while fetching pod', error);
    }
});
const getPodMetrics = (namespace, pod) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const response = yield fetch(`${baseUrl}/apis/metrics.k8s.io/v1beta1/namespaces/${namespace}/pods/${pod}`);
        const parsedResponse = yield response.json();
        return parsedResponse;
    }
    catch (error) {
        console.log('Error while fetching pod metrics', error);
    }
});
const scaleDeployment = (namespace, deployment, replicas) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const response = yield fetch(`${baseUrl}/apis/apps/v1/namespaces/${namespace}/deployments/${deployment}/scale`, {
            method: 'PUT',
            body: JSON.stringify({
                spec: {
                    replicas,
                },
            }),
        });
        return yield response.json();
    }
    catch (error) {
        console.log('Error while scaling deployment', error);
    }
});
exports.client = {
    getNamespaces,
    getDeployments,
    getDeployment,
    getPods,
    getPod,
    getPodMetrics,
    scaleDeployment,
};
//# sourceMappingURL=k8s-client.js.map