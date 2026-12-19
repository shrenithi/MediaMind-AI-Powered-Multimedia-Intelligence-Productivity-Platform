package com.mediamind.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

@Data
@ConfigurationProperties(prefix = "app")
public class AppProperties {

    private Jwt jwt = new Jwt();
    private Storage storage = new Storage();
    private AiService aiService = new AiService();
    private Cors cors = new Cors();

    @Data
    public static class Jwt {
        private String secret;
        private long accessExpirationMs = 900000L;
        private long refreshExpirationMs = 604800000L;
    }

    @Data
    public static class Storage {
        private String root = "../storage";
        private long maxFileSizeBytes = 262144000L;
    }

    @Data
    public static class AiService {
        private String url = "http://localhost:8001";
        private String internalKey = "mediamind-internal-shared-secret";
        private int connectTimeoutMs = 5000;
        private int readTimeoutMs = 300000;
    }

    @Data
    public static class Cors {
        private List<String> allowedOrigins = List.of("http://localhost:5173", "http://localhost:3000");
    }
}
