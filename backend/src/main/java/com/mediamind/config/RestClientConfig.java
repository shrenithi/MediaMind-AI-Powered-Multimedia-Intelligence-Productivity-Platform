package com.mediamind.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

@Configuration
public class RestClientConfig {

    @Bean
    public RestClient aiServiceRestClient(AppProperties properties) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(properties.getAiService().getConnectTimeoutMs());
        factory.setReadTimeout(properties.getAiService().getReadTimeoutMs());
        return RestClient.builder()
                .baseUrl(properties.getAiService().getUrl())
                .requestFactory(factory)
                .defaultHeader("X-Internal-API-Key", properties.getAiService().getInternalKey())
                .build();
    }
}
