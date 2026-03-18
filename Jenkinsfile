pipeline {
    agent any
    stages{
        stage('Clone repo') {
            steps {
                checkout scmGit(branches: [[name: '*/main']], extensions: [], userRemoteConfigs: [[credentialsId: 'EMTECH2018', url: 'https://github.com/emt-integrations-team-gmail-com/fam-recon-master-frontend.git']])    
            }
        }

        stage('Server intergrations'){
            steps{
                sh 'cp /var/lib/jenkins/ci-files/recon/onprem/frontend/environment.prod.ts src/environments/'
		sh 'cp /var/lib/jenkins/ci-files/recon/onprem/frontend/environment.ts src/environments/'
                sh 'cp /var/lib/jenkins/ci-files/recon/onprem/frontend/angular.conf angular.conf'
		sh 'cp /var/lib/jenkins/ci-files/recon/onprem/frontend/default.conf default.conf'
		sh 'cp /var/lib/jenkins/ci-files/recon/onprem/frontend/nginx.conf nginx.conf'
            }
        }

        stage('Build Docker image'){
            steps {
                script {
                def appName = "reconmasterfrontend"

                sh "docker build -t ${appName}:1.0.0 ." 
            }
            }
            
        }

        stage('Push to Docker Registry'){
            steps{
                
                  withCredentials([usernamePassword(credentialsId: 'dockeruser', usernameVariable: 'dockeruser', passwordVariable: 'dockerpasswd')]) {


                        script {
                            def appName = "reconmasterfrontend"
                            sh """
                            docker login -u ${dockeruser} -p ${dockerpasswd}
                            docker tag ${appName}:1.0.0 docker.io/emtdev/${appName}:1.0.0
                            docker push docker.io/emtdev/${appName}:1.0.0
                            """
                        
                    }
                }

            }

        }

        stage('Deployment'){
            steps{
                sh 'ansible-playbook -i /var/lib/jenkins/ci-files/recon/onprem/frontend/inventory /var/lib/jenkins/ci-files/recon/onprem/frontend/deployment.yml'
            }
        }
    }
}
