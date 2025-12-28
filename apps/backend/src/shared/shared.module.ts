import { Global, Module } from "@nestjs/common";
import { RedisService } from "./redis";
import { ResilienceModule } from "./resilience";

const providers = [
    RedisService,
]

@Global()
@Module({
    imports: [ResilienceModule],
    providers,
    exports: [...providers, ResilienceModule],
})
export class SharedModule {}