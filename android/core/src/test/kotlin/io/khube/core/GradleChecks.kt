package io.khube.core

import java.io.File
import kotlin.test.Test

class GradleChecks {
    @Test fun allCoreChecks(){CoreChecks.run(File("../app/src/main/assets/cfop.tsv").readText())}
}
