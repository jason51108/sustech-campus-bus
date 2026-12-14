plugins {
    id("com.android.application")
}

android {
    namespace = "cn.campusride.sustech"
    compileSdk = 35

    defaultConfig {
        applicationId = "cn.campusride.sustech"
        minSdk = 26
        targetSdk = 34
        versionCode = 4
        versionName = "2.2.0"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
