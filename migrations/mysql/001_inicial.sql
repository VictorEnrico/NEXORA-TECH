-- Nexora TI — esquema inicial do banco nexora_ti (MySQL 8)
-- RNF12: chaves estrangeiras e UNIQUE ativas; chamados e manutenções nunca são excluídos.

CREATE TABLE DEPARTAMENTO (
  id_departamento INT AUTO_INCREMENT PRIMARY KEY,
  nome            VARCHAR(80)  NOT NULL UNIQUE,
  andar           TINYINT      NOT NULL CHECK (andar BETWEEN 1 AND 4)
) ENGINE=InnoDB;

CREATE TABLE FUNCIONARIO (
  id_funcionario  INT AUTO_INCREMENT PRIMARY KEY,
  nome            VARCHAR(120) NOT NULL,
  cpf             CHAR(11)     NOT NULL UNIQUE,
  email           VARCHAR(120) NOT NULL UNIQUE,
  cargo           VARCHAR(80)  NULL,
  id_departamento INT          NOT NULL,
  ativo           TINYINT(1)   NOT NULL DEFAULT 1,
  CONSTRAINT fk_func_depto FOREIGN KEY (id_departamento) REFERENCES DEPARTAMENTO (id_departamento)
) ENGINE=InnoDB;

CREATE TABLE USUARIO_SISTEMA (
  id_usuario        INT AUTO_INCREMENT PRIMARY KEY,
  id_funcionario    INT          NOT NULL UNIQUE,
  login             VARCHAR(40)  NOT NULL UNIQUE,
  senha_hash        CHAR(60)     NOT NULL,
  perfil            ENUM('FUNCIONARIO','TECNICO','ADMIN','GESTOR') NOT NULL,
  ativo             TINYINT(1)   NOT NULL DEFAULT 1,
  tentativas_falhas INT          NOT NULL DEFAULT 0,
  bloqueado_ate     DATETIME     NULL,
  CONSTRAINT fk_usuario_func FOREIGN KEY (id_funcionario) REFERENCES FUNCIONARIO (id_funcionario)
) ENGINE=InnoDB;

CREATE TABLE VLAN (
  id_vlan    INT          PRIMARY KEY,
  nome       VARCHAR(60)  NOT NULL,
  sub_rede   VARCHAR(15)  NOT NULL UNIQUE,
  mascara    VARCHAR(15)  NOT NULL,
  gateway    VARCHAR(15)  NOT NULL,
  finalidade VARCHAR(160) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE TIPO_DISPOSITIVO (
  id_tipo INT AUTO_INCREMENT PRIMARY KEY,
  nome    VARCHAR(40) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE DISPOSITIVO_REDE (
  id_dispositivo  INT AUTO_INCREMENT PRIMARY KEY,
  nome            VARCHAR(60) NOT NULL UNIQUE,
  id_tipo         INT         NOT NULL,
  modelo          VARCHAR(80) NOT NULL,
  mac             CHAR(17)    NOT NULL UNIQUE,
  andar           TINYINT     NOT NULL CHECK (andar BETWEEN 1 AND 4),
  sala            VARCHAR(30) NULL,
  id_departamento INT         NOT NULL,
  id_vlan         INT         NOT NULL,
  status          ENUM('ATIVO','EM_MANUTENCAO','INATIVO') NOT NULL DEFAULT 'ATIVO',
  CONSTRAINT fk_disp_tipo  FOREIGN KEY (id_tipo)         REFERENCES TIPO_DISPOSITIVO (id_tipo),
  CONSTRAINT fk_disp_depto FOREIGN KEY (id_departamento) REFERENCES DEPARTAMENTO (id_departamento),
  CONSTRAINT fk_disp_vlan  FOREIGN KEY (id_vlan)         REFERENCES VLAN (id_vlan),
  INDEX idx_disp_filtros (id_tipo, andar, id_departamento, id_vlan, status),
  INDEX idx_disp_andar (andar),
  INDEX idx_disp_depto (id_departamento),
  INDEX idx_disp_vlan (id_vlan),
  INDEX idx_disp_status (status)
) ENGINE=InnoDB;

CREATE TABLE SERVIDOR (
  id_servidor         INT AUTO_INCREMENT PRIMARY KEY,
  id_dispositivo      INT          NOT NULL UNIQUE,
  sistema_operacional VARCHAR(60)  NOT NULL,
  servico             VARCHAR(120) NOT NULL,
  ambiente            ENUM('PRODUCAO','TESTE') NOT NULL,
  CONSTRAINT fk_serv_disp FOREIGN KEY (id_dispositivo) REFERENCES DISPOSITIVO_REDE (id_dispositivo)
) ENGINE=InnoDB;

CREATE TABLE ENDERECO_IP (
  id_ip          INT AUTO_INCREMENT PRIMARY KEY,
  id_vlan        INT         NOT NULL,
  endereco       VARCHAR(15) NOT NULL UNIQUE,
  id_dispositivo INT         NULL,
  CONSTRAINT fk_ip_vlan FOREIGN KEY (id_vlan)        REFERENCES VLAN (id_vlan),
  CONSTRAINT fk_ip_disp FOREIGN KEY (id_dispositivo) REFERENCES DISPOSITIVO_REDE (id_dispositivo),
  INDEX idx_ip_disp (id_dispositivo)
) ENGINE=InnoDB;

CREATE TABLE SERVICO_TI (
  id_servico      INT AUTO_INCREMENT PRIMARY KEY,
  nome            VARCHAR(80)  NOT NULL UNIQUE,
  descricao       VARCHAR(255) NULL,
  id_departamento INT          NOT NULL,
  criticidade     ENUM('BAIXA','MEDIA','ALTA') NOT NULL,
  ativo           TINYINT(1)   NOT NULL DEFAULT 1,
  CONSTRAINT fk_servico_depto FOREIGN KEY (id_departamento) REFERENCES DEPARTAMENTO (id_departamento)
) ENGINE=InnoDB;

CREATE TABLE CHAMADO (
  id_chamado      INT AUTO_INCREMENT PRIMARY KEY,
  assunto         VARCHAR(120) NOT NULL,
  descricao       TEXT         NOT NULL,
  id_solicitante  INT          NOT NULL,
  id_tecnico      INT          NULL,
  id_dispositivo  INT          NULL,
  prioridade      ENUM('BAIXA','MEDIA','ALTA','CRITICA') NULL,
  status          ENUM('ABERTO','EM_ATENDIMENTO','RESOLVIDO','FECHADO') NOT NULL DEFAULT 'ABERTO',
  data_abertura   DATETIME     NOT NULL,
  data_resolucao  DATETIME     NULL,
  data_fechamento DATETIME     NULL,
  CONSTRAINT fk_cham_solic FOREIGN KEY (id_solicitante) REFERENCES FUNCIONARIO (id_funcionario),
  CONSTRAINT fk_cham_tec   FOREIGN KEY (id_tecnico)     REFERENCES FUNCIONARIO (id_funcionario),
  CONSTRAINT fk_cham_disp  FOREIGN KEY (id_dispositivo) REFERENCES DISPOSITIVO_REDE (id_dispositivo),
  INDEX idx_cham_solic (id_solicitante),
  INDEX idx_cham_status (status),
  INDEX idx_cham_abertura (data_abertura)
) ENGINE=InnoDB;

CREATE TABLE CHAMADO_SERVICO (
  id_chamado INT NOT NULL,
  id_servico INT NOT NULL,
  PRIMARY KEY (id_chamado, id_servico),
  CONSTRAINT fk_cs_chamado FOREIGN KEY (id_chamado) REFERENCES CHAMADO (id_chamado),
  CONSTRAINT fk_cs_servico FOREIGN KEY (id_servico) REFERENCES SERVICO_TI (id_servico)
) ENGINE=InnoDB;

CREATE TABLE MANUTENCAO (
  id_manutencao   INT AUTO_INCREMENT PRIMARY KEY,
  id_dispositivo  INT           NOT NULL,
  id_tecnico      INT           NOT NULL,
  id_chamado      INT           NULL,
  data_manutencao DATE          NOT NULL,
  descricao       TEXT          NOT NULL,
  custo           DECIMAL(10,2) NOT NULL CHECK (custo >= 0),
  data_conclusao  DATETIME      NULL,
  CONSTRAINT fk_man_disp    FOREIGN KEY (id_dispositivo) REFERENCES DISPOSITIVO_REDE (id_dispositivo),
  CONSTRAINT fk_man_tec     FOREIGN KEY (id_tecnico)     REFERENCES FUNCIONARIO (id_funcionario),
  CONSTRAINT fk_man_chamado FOREIGN KEY (id_chamado)     REFERENCES CHAMADO (id_chamado),
  INDEX idx_man_disp (id_dispositivo)
) ENGINE=InnoDB;
