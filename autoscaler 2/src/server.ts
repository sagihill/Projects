import { AutoScaler } from "./autoscaler";
import express, { Express, Router } from "express";
import cors from "cors";


export const autoScalerInstance = new AutoScaler({ collectionIntervalMS: 1000 });
void autoScalerInstance.startAutoScaler();

const autoScalerRouter: Router = Router();

autoScalerRouter.get('/deployments', autoScalerInstance.getDeployments);
autoScalerRouter.post('/policies', autoScalerInstance.addNewPolicy);

export const app: Express = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());


app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));

app.use("/", autoScalerRouter);